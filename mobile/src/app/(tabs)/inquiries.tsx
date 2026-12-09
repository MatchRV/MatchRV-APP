import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RvPhoto } from '@/components/rv-card';
import { SignInGate } from '@/components/sign-in-gate';
import { SiteFooter } from '@/components/site-footer';
import { Button, Card, Chip, Field, Loading, Notice } from '@/components/ui';
import { errorMessage, formatPrice, inquiryStatusColor, inquiryStatusLabel } from '@/lib/format';
import { usePageWidth } from '@/lib/layout';
import { openRv } from '@/lib/nav';
import { postAlertNotification } from '@/lib/notifications';
import {
  arrivalAlertToFilter,
  computeArrivalAlertUpdate,
  createArrivalAlertRecord,
  loadArrivalAlerts,
  persistArrivalAlerts,
  validateArrivalAlertInput,
  type ArrivalAlertRecord,
} from '@/lib/storage/arrival-alerts';
import { useAuth } from '@/state/auth';
import { useDiscover } from '@/state/discover';
import { mcp } from '@/state/services';
import { useToast } from '@/state/toast';
import { useUserData } from '@/state/user-data';
import { Brand, Colors, Radius, Spacing, Type } from '@/theme';

async function registerAlertOnServer(alert: {
  query: string;
  location: string;
  maxPriceUsd: number | null;
  email: string;
  phone: string;
}): Promise<boolean> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (host !== 'matchrv.com' && host !== 'www.matchrv.com') return false;
  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        leadSource: 'rv_arrival_alert',
        contactEmail: alert.email,
        contactPhone: alert.phone || null,
        message: `RV Arrival Alert: ${alert.query}${alert.location ? ` near ${alert.location}` : ''}${alert.maxPriceUsd ? ` under $${alert.maxPriceUsd.toLocaleString()}` : ''}`,
        listingSnapshot: {
          requestedModel: alert.query,
          location: alert.location || null,
          maxPriceUsd: alert.maxPriceUsd,
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export default function InquiriesScreen() {
  const page = usePageWidth(880);
  const { user, initializing } = useAuth();
  const { inquiries, refreshInquiryStatus, refreshingInquiryId } = useUserData();
  const discover = useDiscover();
  const toast = useToast();

  const [tab, setTab] = useState<'alerts' | 'inquiries'>('alerts');
  const [alerts, setAlerts] = useState<ArrivalAlertRecord[]>(() => loadArrivalAlerts());
  const [rvQuery, setRvQuery] = useState('');
  const [location, setLocation] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [lastCreatedBanner, setLastCreatedBanner] = useState<string | null>(null);

  if (initializing) return <Loading />;

  const saveAlerts = (next: ArrivalAlertRecord[]) => {
    setAlerts(next);
    persistArrivalAlerts(next);
  };

  const handleCreateAlert = async () => {
    const err = validateArrivalAlertInput({
      query: rvQuery,
      location,
      maxPriceText: maxPrice,
      email,
      phone,
    });
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setLastCreatedBanner(null);
    setSubmitting(true);
    try {
      const draftRecord = createArrivalAlertRecord(
        { query: rvQuery, location, maxPriceText: maxPrice, email, phone },
        [],
        false,
      );
      const filter = arrivalAlertToFilter(draftRecord);
      let initialIds: string[] = [];
      try {
        const res = await mcp.searchRvs(filter, [], 10);
        initialIds = res.units.map((u) => u.unitId);
      } catch {
        // Best-effort initial live scan; still save the alert.
      }
      const serverRegistered = await registerAlertOnServer({
        query: draftRecord.query,
        location: draftRecord.location,
        maxPriceUsd: draftRecord.maxPriceUsd,
        email: draftRecord.email,
        phone: draftRecord.phone,
      });
      const record: ArrivalAlertRecord = {
        ...draftRecord,
        matchedUnitIds: Array.from(new Set(initialIds)),
        serverRegistered,
      };
      saveAlerts([record, ...alerts]);
      setRvQuery('');
      setLocation('');
      setMaxPrice('');

      if (initialIds.length > 0) {
        setLastCreatedBanner(
          `Alert saved for "${record.query}". Good news: ${initialIds.length} matching ${initialIds.length === 1 ? 'RV is' : 'RVs are'} already live on MatchRV right now.`,
        );
      } else {
        setLastCreatedBanner(
          `Alert saved for "${record.query}". We saved your request for ${record.email} and you can check live arrivals anytime below.`,
        );
      }
      toast(`Watching for ${record.query}`);
    } catch (e) {
      setFormError(errorMessage(e, 'Could not create RV arrival alert.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckNow = async (alert: ArrivalAlertRecord) => {
    setCheckingId(alert.id);
    try {
      const res = await mcp.searchRvs(arrivalAlertToFilter(alert), [], 10);
      const liveIds = res.units.map((u) => u.unitId);
      const updated = computeArrivalAlertUpdate(alert, liveIds);
      saveAlerts(alerts.map((a) => (a.id === alert.id ? updated : a)));
      if (updated.newMatchUnitIds.length > 0) {
        const msg = `${updated.newMatchUnitIds.length} new "${alert.query}" listing${updated.newMatchUnitIds.length === 1 ? '' : 's'} just hit MatchRV!`;
        toast(msg);
        await postAlertNotification('MatchRV Arrival Alert', msg);
      } else if (liveIds.length > 0) {
        toast(`${liveIds.length} matching "${alert.query}" RV${liveIds.length === 1 ? '' : 's'} live right now.`);
      } else {
        toast(`No "${alert.query}" listings on the site yet. Still watching.`);
      }
    } catch (e) {
      toast(errorMessage(e, 'Could not check live inventory right now.'));
    } finally {
      setCheckingId(null);
    }
  };

  const handleViewMatches = (alert: ArrivalAlertRecord) => {
    discover.applyFilter(arrivalAlertToFilter(alert));
    router.navigate('/');
  };

  const handleRemoveAlert = (id: string) => {
    saveAlerts(alerts.filter((a) => a.id !== id));
    toast('RV arrival alert removed');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Colors.background }} edges={['top']}>
      <View style={[styles.tabs, page]}>
        <Chip
          label={`RV Arrival Alerts (${alerts.length})`}
          selected={tab === 'alerts'}
          onPress={() => setTab('alerts')}
        />
        <Chip
          label={`Dealer Inquiries (${inquiries.data.length})`}
          selected={tab === 'inquiries'}
          onPress={() => setTab('inquiries')}
        />
      </View>

      <ScrollView contentContainerStyle={[{ padding: Spacing.lg }, page]}>
        {tab === 'alerts' ? (
          <>
            <Text style={[Type.headlineLarge, { color: Colors.text }]} accessibilityRole="header">
              Get Notified When Your RV Arrives
            </Text>
            <Text style={[Type.bodyMedium, { color: Colors.textMuted, marginTop: 4, marginBottom: Spacing.lg }]}>
              Looking for a specific coach like a Tiffin Allegro Open Road 36UA? Tell us the exact model and we will watch live dealer inventory and notify you once it hits the site.
            </Text>

            <Card>
              <Field
                label="Specific RV model or floorplan *"
                value={rvQuery}
                onChangeText={setRvQuery}
                placeholder="e.g. Tiffin Allegro Open Road 36UA"
                testID="arrival-alert-query"
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Location or ZIP (optional)"
                    value={location}
                    onChangeText={setLocation}
                    placeholder="e.g. Austin, TX or 78701"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Max price (optional)"
                    value={maxPrice}
                    onChangeText={setMaxPrice}
                    keyboardType="numeric"
                    placeholder="e.g. 175000"
                  />
                </View>
              </View>
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Email for alerts *"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    placeholder="you@example.com"
                    testID="arrival-alert-email"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Phone / SMS (optional)"
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    placeholder="(555) 123-4567"
                  />
                </View>
              </View>

              {formError ? <Notice tone="error">{formError}</Notice> : null}
              {lastCreatedBanner ? <Notice title="Arrival alert active">{lastCreatedBanner}</Notice> : null}

              <Button
                title={submitting ? 'Checking live inventory…' : 'Notify Me When It Hits the Site'}
                loading={submitting}
                onPress={handleCreateAlert}
                testID="arrival-alert-submit"
              />
            </Card>

            <Text style={[Type.titleLarge, { color: Colors.text, marginTop: Spacing.lg, marginBottom: Spacing.sm }]} accessibilityRole="header">
              Your RV Watchlist ({alerts.length})
            </Text>

            {alerts.length === 0 ? (
              <Notice>
                No RV arrival alerts yet. Enter any make, model, or floorplan above (like Tiffin Allegro Open Road 36UA) to start watching.
              </Notice>
            ) : (
              alerts.map((a) => (
                <Card key={a.id}>
                  <View style={styles.alertHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={[Type.titleMedium, { color: Colors.text }]}>{a.query}</Text>
                      <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                        {[
                          a.location ? `Near ${a.location}` : 'Nationwide',
                          a.maxPriceUsd ? `Under ${formatPrice(a.maxPriceUsd)}` : null,
                          `Notify: ${a.email}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusPill,
                        a.newMatchUnitIds.length > 0 && styles.statusPillHit,
                      ]}>
                      <Text
                        style={[
                          Type.labelSmall,
                          { color: a.newMatchUnitIds.length > 0 ? Colors.onAccent : Colors.accent },
                        ]}>
                        {a.newMatchUnitIds.length > 0
                          ? `${a.newMatchUnitIds.length} NEW`
                          : a.matchedUnitIds.length > 0
                            ? `${a.matchedUnitIds.length} LIVE`
                            : 'WATCHING'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.alertActions}>
                    <Button
                      title={checkingId === a.id ? 'Checking…' : 'Check Live Now'}
                      compact
                      variant="outline"
                      loading={checkingId === a.id}
                      onPress={() => void handleCheckNow(a)}
                    />
                    <Button
                      title={a.matchedUnitIds.length > 0 ? `View Matches (${a.matchedUnitIds.length})` : 'Search Now'}
                      compact
                      onPress={() => handleViewMatches(a)}
                    />
                    <View style={{ flex: 1 }} />
                    <Pressable
                      onPress={() => handleRemoveAlert(a.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove arrival alert for ${a.query}`}>
                      <Text style={[Type.labelLarge, { color: Brand.passCoral }]}>Remove</Text>
                    </Pressable>
                  </View>
                </Card>
              ))
            )}
          </>
        ) : !user ? (
          <View>
            <Notice title="Guest dealer inquiries">
              You can contact any dealer right from an RV listing without signing in. Sign in to keep a synced history of sent dealer messages and replies here.
            </Notice>
            <SignInGate feature="synced dealer inquiry history" />
          </View>
        ) : (
          <View>
            <Text style={[Type.headlineLarge, { color: Colors.text, marginBottom: Spacing.md }]} accessibilityRole="header">
              Dealer Inquiries
            </Text>
            {inquiries.status === 'loading' ? <Loading /> : null}
            {inquiries.status === 'error' ? <Notice tone="error">{inquiries.error}</Notice> : null}
            {inquiries.status === 'ready' && inquiries.data.length === 0 ? (
              <Notice>No inquiries yet. Open an RV and tap “Contact Dealer” to ask about price and availability.</Notice>
            ) : null}
            {inquiries.data.map((item) => (
              <Card key={item.id}>
                <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                  <RvPhoto uri={item.imageUrl} style={{ width: 72, height: 56, borderRadius: Radius.sm }} alt={item.rvTitle} />
                  <View style={{ flex: 1 }}>
                    <Text style={[Type.titleSmall, { color: Colors.text }]} numberOfLines={2}>
                      {item.rvTitle}
                    </Text>
                    <Text style={[Type.bodySmall, { color: Colors.textMuted }]}>
                      {[item.dealerName, item.dealerLocation].filter(Boolean).join(' · ')}
                    </Text>
                    {item.priceUsd ? <Text style={[Type.labelMedium, { color: Colors.accent }]}>{formatPrice(item.priceUsd)}</Text> : null}
                  </View>
                </View>
                <Text style={[Type.labelMedium, { color: inquiryStatusColor(item.status), marginTop: Spacing.sm }]}>
                  {inquiryStatusLabel(item.status)}
                  {item.dryRun ? ' (test)' : ''}
                </Text>
                <Text style={[Type.bodySmall, { color: Colors.textMuted, marginTop: 4 }]} numberOfLines={3}>
                  “{item.message}”
                </Text>
                {item.dealerReply ? <Notice title="Dealer reply">{item.dealerReply}</Notice> : null}
                <View style={{ flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm }}>
                  <Button
                    title="Refresh Status"
                    compact
                    variant="outline"
                    loading={refreshingInquiryId === item.id}
                    onPress={() => refreshInquiryStatus(item)}
                    style={{ flex: 1 }}
                  />
                  <Button title="View RV" compact onPress={() => openRv(item.unitId)} style={{ flex: 1 }} />
                </View>
              </Card>
            ))}
          </View>
        )}
        <SiteFooter />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
  },
  twoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  statusPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: Brand.aquaInk,
  },
  statusPillHit: {
    backgroundColor: Colors.accent,
  },
  alertActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
});
