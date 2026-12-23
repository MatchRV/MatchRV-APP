// Two-step verified dealer inquiry: prepare_dealer_inquiry (sends nothing) → preview → explicit
// confirm → send_dealer_inquiry → optional Firestore record when signed in; works for guests too.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, Card, Field, Loading, Notice } from '@/components/ui';
import { WidePageHeader } from '@/components/page-header';
import { receiptTitle } from '@/lib/shop-entry';
import { showAlert } from '@/lib/dialog';
import { trackWeb } from '@/lib/web-analytics';
import { errorMessage, formatPrice } from '@/lib/format';
import type { DealerInquiryPreview, DealerInquiryReceipt, RvDetail } from '@/lib/models/rv';
import { usePageWidth } from '@/lib/layout';
import { useAuth } from '@/state/auth';
import { mcp } from '@/state/services';
import { useToast } from '@/state/toast';
import { useUserData } from '@/state/user-data';
import { Colors, Spacing, Type } from '@/theme';

type Flow =
  | { kind: 'idle' }
  | { kind: 'preparing' }
  | { kind: 'preview'; preview: DealerInquiryPreview }
  | { kind: 'sending'; preview: DealerInquiryPreview }
  | { kind: 'sent'; receipt: DealerInquiryReceipt; preview: DealerInquiryPreview }
  | { kind: 'error'; message: string };

export default function InquiryScreen() {
  const page = usePageWidth(720);
  const { id } = useLocalSearchParams<{ id: string }>();
  const unitId = String(id ?? '');
  const { user, initializing } = useAuth();
  const { recordInquiry } = useUserData();
  const toast = useToast();
  const [detail, setDetail] = useState<RvDetail | null>(() => mcp.getCachedDetail(unitId) ?? null);
  const [name, setName] = useState(user?.displayName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState(
    `Hi, I'm interested in the ${detail?.title ?? 'RV'}${detail?.stockNumber ? ` (stock #${detail.stockNumber})` : ''}. Is it still available, and what is the out-the-door price?`,
  );
  const messageEditedRef = useRef(false);
  const busy = useRef(false);
  const confirming = useRef(false);
  const [historyFailed, setHistoryFailed] = useState(false);
  const [flow, setFlow] = useState<Flow>({ kind: 'idle' });

  useEffect(() => {
    if (!detail) {
      void mcp
        .getRv(unitId)
        .then((loaded) => {
          setDetail(loaded);
          if (!messageEditedRef.current) {
            setMessage(
              `Hi, I'm interested in the ${loaded.title}${loaded.stockNumber ? ` (stock #${loaded.stockNumber})` : ''}. Is it still available, and what is the out-the-door price?`,
            );
          }
        })
        .catch(() => {});
    }
  }, [detail, unitId]);

  if (initializing) return <Loading />;

  const prepare = async () => {
    if (busy.current) return;
    busy.current = true;
    setFlow({ kind: 'preparing' });
    try {
      const preview = await mcp.prepareDealerInquiry({ unitId, name, email, phone, message });
      setFlow({ kind: 'preview', preview });
    } catch (e) {
      setFlow({ kind: 'error', message: errorMessage(e, 'Could not prepare dealer inquiry preview.') });
    } finally {
      busy.current = false;
    }
  };

  const send = async (preview: DealerInquiryPreview) => {
    if (busy.current) return;
    busy.current = true;
    trackWeb({ event: 'website_cta_click', cta: 'contact_dealer_send', listingId: unitId });
    setFlow({ kind: 'sending', preview });
    let receipt: DealerInquiryReceipt;
    try {
      receipt = await mcp.sendDealerInquiry(preview.confirmationToken, false);
    } catch (e) {
      busy.current = false;
      setFlow({ kind: 'error', message: errorMessage(e, 'Could not verify submission. Check your inquiries before retrying.') });
      return;
    }
    setFlow({ kind: 'sent', receipt, preview });
    toast(receiptTitle(receipt));
    if (user && receipt.statusToken && !receipt.dryRun && receipt.status !== 'dry_run') {
      try { await recordInquiry(unitId, preview, receipt, detail); }
      catch { setHistoryFailed(true); }
    }
  };

  const confirmSend = (preview: DealerInquiryPreview) => {
    if (busy.current || confirming.current) return;
    confirming.current = true;
    try {
      showAlert('Send to dealer?', `Authorize MatchRV to share your reviewed message and contact information with ${preview.dealerName}.`, [
        { text: 'Cancel', style: 'cancel', onPress: () => { confirming.current = false; } },
        { text: 'Send', onPress: () => { confirming.current = false; void send(preview); } },
      ]);
    } catch {
      confirming.current = false;
      // Fail closed: if the confirmation cannot be shown, nothing is sent.
    }
  };

  if (flow.kind === 'sent') {
    const replyContact = [flow.preview.shopperEmail, flow.preview.shopperPhone].filter(Boolean).join(' or ');
    return (
      <ScrollView contentContainerStyle={[{ padding: Spacing.lg }, page]}>
        <Notice title={receiptTitle(flow.receipt)}>{flow.receipt.statusMessage}</Notice>
        <Card style={{ marginBottom: Spacing.lg }}>
          <Text style={[Type.titleSmall, { color: Colors.text }]}>To: {flow.preview.dealerName}</Text>
          <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.xs }]}>
            Inquiry ID {flow.receipt.inquiryId} · status {flow.receipt.status.replace(/_/g, ' ')}
          </Text>
          <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>
            {historyFailed ? 'Could not save to your account. Keep the inquiry ID above.'
              : flow.receipt.status === 'failed' || flow.receipt.status === 'unknown' || flow.receipt.status === 'dry_run' || flow.receipt.dryRun ? 'No delivery confirmed. Keep this ID for support.'
              : user && flow.receipt.statusToken
              ? 'Track replies on the Inquiries tab.'
              : replyContact
                ? `Replies about this RV will come to ${replyContact}. Save this Inquiry ID for your records.`
                : 'Save this Inquiry ID for your records.'}
          </Text>
        </Card>
        <Button title="Done" onPress={() => router.back()} />
        {user ? (
          <Button title="View Inquiries" variant="ghost" onPress={() => router.navigate('/inquiries')} style={{ marginTop: Spacing.sm }} />
        ) : null}
      </ScrollView>
    );
  }

  const preview = flow.kind === 'preview' || flow.kind === 'sending' ? flow.preview : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[{ padding: Spacing.lg }, page]} keyboardShouldPersistTaps="handled">
        <WidePageHeader title="Contact Dealer" />
        {detail ? <Text style={[Type.titleLarge, { color: Colors.text, marginBottom: Spacing.md }]}>{detail.title}</Text> : null}
        {flow.kind === 'error' ? <Notice tone="error">{flow.message}</Notice> : null}

        {preview ? (
          <Card>
            <Text style={[Type.labelSmall, { color: Colors.accent }]}>Preview — nothing has been sent yet</Text>
            <Text style={[Type.titleMedium, { color: Colors.text, marginTop: Spacing.sm }]}>To: {preview.dealerName}</Text>
            {preview.dealerLocation ? <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>{preview.dealerLocation}</Text> : null}
            <Text style={[Type.labelSmall, { color: Colors.accent }]}>Delivery: {preview.deliveryMethod}</Text>
            <Text style={[Type.titleSmall, { color: Colors.text, marginTop: Spacing.sm }]}>RV: {preview.rvTitle}</Text>
            <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
              {[preview.stockNumber ? `Stock #${preview.stockNumber}` : null, preview.vin ? `VIN ${preview.vin}` : null, preview.priceUsd ? `Last listed at ${formatPrice(preview.priceUsd)}` : 'Price on request']
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <Text style={[Type.bodySmall, { color: Colors.text, marginTop: Spacing.sm }]}>
              From: {preview.shopperName}
              {[preview.shopperEmail, preview.shopperPhone].filter(Boolean).map((c) => ` · ${c}`).join('')}
            </Text>
            <Text style={[Type.bodyMedium, { color: Colors.text, marginTop: Spacing.sm }]}>“{preview.message}”</Text>
            {preview.expiresAt ? <Text style={[Type.labelSmall, { color: Colors.textMuted, marginTop: Spacing.sm }]}>Preview expires {preview.expiresAt}</Text> : null}
            <Text style={[Type.bodySmall, { color: Colors.text, marginTop: Spacing.md }]}>
              By confirming, you authorize MatchRV to share this message and your contact details with {preview.dealerName} about this RV.
            </Text>
            <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md }}>
              <Button title="Edit" variant="outline" style={{ flex: 1 }} onPress={() => setFlow({ kind: 'idle' })} disabled={flow.kind === 'sending'} />
              <Button
                title="Confirm & Send"
                style={{ flex: 1 }}
                loading={flow.kind === 'sending'}
                onPress={() => confirmSend(preview)}
                testID="inquiry-confirm"
              />
            </View>
          </Card>
        ) : (
          <>
            <Field label="Your Full Name *" value={name} onChangeText={setName} autoComplete="name" />
            <Field label="Email Address" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Field label="Phone Number (optional if email provided)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
            <Field
              label="Message to Dealer *"
              value={message}
              onChangeText={(t) => {
                messageEditedRef.current = true;
                setMessage(t.slice(0, 1800));
              }}
              multiline
            />
            <Button
              title={flow.kind === 'preparing' ? 'Preparing verified preview…' : 'Review message'}
              loading={flow.kind === 'preparing'}
              disabled={!name.trim() || (!email.trim() && !phone.trim()) || !message.trim()}
              onPress={prepare}
              testID="inquiry-preview"
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
