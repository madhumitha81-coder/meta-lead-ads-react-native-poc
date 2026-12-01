import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  AppState,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';
import wsService from '../services/websocketService';
import LeadCard from '../components/LeadCard';

// ─── WebSocket URL Configuration ─────────────────────────────────────────────
// Web / iOS Simulator: Use localhost
// Android Emulator:    Use 10.0.2.2 — the emulator routes this to the host machine's localhost
// Physical device:     Use your computer's local Wi-Fi IP (e.g. 192.168.1.10)
const WS_URL =
  Platform.OS === 'web' || Platform.OS === 'ios'
    ? 'ws://localhost:3000'
    : 'ws://10.0.2.2:3000';

/**
 * LeadsScreen
 *
 * The main screen of the app. Displays a live-updating list of leads submitted
 * via Meta Lead Ads. New leads appear at the top of the list in real-time
 * via WebSocket — no page refresh or manual action needed.
 */
function LeadsScreen() {
  const [leads, setLeads] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [newLeadIds, setNewLeadIds] = useState(new Set());

  const appState = useRef(AppState.currentState);

  // ── Message handler ──────────────────────────────────────────────────────────
  const handleWebSocketMessage = useCallback((message) => {
    if (message.type === 'CONNECTION_STATUS') {
      setIsConnected(message.connected);
      return;
    }

    if (message.type === 'CONNECTED') {
      setIsConnected(true);
      return;
    }

    if (message.type === 'NEW_LEAD') {
      const newLead = {
        ...message.lead,
        // Add a client-side receivedAt timestamp for display
        receivedAt: new Date().toISOString(),
        // Use the leadgen id as the list key; fall back to a unique timestamp
        _listKey: message.lead.id || `lead-${Date.now()}`,
      };

      // Prepend the new lead so it appears at the top of the list
      setLeads((prevLeads) => [newLead, ...prevLeads]);

      // Mark this lead as "new" so it shows the NEW badge + animation
      setNewLeadIds((prev) => {
        const updated = new Set(prev);
        updated.add(newLead._listKey);
        return updated;
      });

      // Remove the NEW badge after 5 seconds
      setTimeout(() => {
        setNewLeadIds((prev) => {
          const updated = new Set(prev);
          updated.delete(newLead._listKey);
          return updated;
        });
      }, 5000);
    }
  }, []);

  // ── WebSocket lifecycle ──────────────────────────────────────────────────────
  useEffect(() => {
    // Connect when the screen mounts
    wsService.connect(WS_URL);
    wsService.addListener(handleWebSocketMessage);

    // Handle App State changes: reconnect when app comes back to foreground
    // Mobile OS may suspend background processes — the socket may have dropped
    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        console.log('[LeadsScreen] App foregrounded — ensuring WS is connected...');
        wsService.connect(WS_URL);
      }
      appState.current = nextState;
    });

    // Cleanup when the screen unmounts
    return () => {
      wsService.removeListener(handleWebSocketMessage);
      appStateSubscription.remove();
      // Note: We do NOT disconnect the singleton here because the app only has
      // one screen. If you add navigation, only disconnect on full logout.
    };
  }, [handleWebSocketMessage]);

  // ── Render helpers ───────────────────────────────────────────────────────────
  const renderLead = ({ item }) => (
    <LeadCard
      lead={item}
      isNew={newLeadIds.has(item._listKey)}
    />
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>📋</Text>
      <Text style={styles.emptyTitle}>No leads yet</Text>
      <Text style={styles.emptySubtitle}>
        Submit a lead via the{'\n'}Meta Lead Testing Tool{'\n'}to see it appear here instantly.
      </Text>
    </View>
  );

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#0D0D1A" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Live Leads</Text>
          <Text style={styles.headerSubtitle}>
            {leads.length} lead{leads.length !== 1 ? 's' : ''} captured
          </Text>
        </View>

        {/* Connection status indicator */}
        <View style={styles.statusRow}>
          <View style={[styles.statusDot, isConnected ? styles.dotConnected : styles.dotDisconnected]} />
          <Text style={[styles.statusText, isConnected ? styles.textConnected : styles.textDisconnected]}>
            {isConnected ? 'Live' : 'Connecting…'}
          </Text>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Leads List */}
      <FlatList
        data={leads}
        keyExtractor={(item) => item._listKey}
        renderItem={renderLead}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={[
          styles.listContent,
          leads.length === 0 && styles.listContentEmpty,
        ]}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0D0D1A',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    color: '#5A5A7A',
    fontSize: 13,
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E2E',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  dotConnected: {
    backgroundColor: '#4CAF50',
  },
  dotDisconnected: {
    backgroundColor: '#F44336',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  textConnected: {
    color: '#4CAF50',
  },
  textDisconnected: {
    color: '#F44336',
  },
  divider: {
    height: 1,
    backgroundColor: '#1E1E2E',
    marginHorizontal: 20,
    marginBottom: 12,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  listContentEmpty: {
    flexGrow: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 10,
  },
  emptySubtitle: {
    color: '#5A5A7A',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
});

export default LeadsScreen;
