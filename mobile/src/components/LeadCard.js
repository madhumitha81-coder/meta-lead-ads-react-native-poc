import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';

/**
 * LeadCard
 * Displays a single lead's details with a smooth slide-in + fade-in animation.
 * The animation runs automatically when the component mounts.
 *
 * @param {object}  lead         - The lead data object from the WebSocket message.
 * @param {boolean} isNew        - If true, play the entrance animation.
 */
function LeadCard({ lead, isNew }) {
  const slideAnim = useRef(new Animated.Value(isNew ? -60 : 0)).current;
  const fadeAnim = useRef(new Animated.Value(isNew ? 0 : 1)).current;

  useEffect(() => {
    if (isNew) {
      // Run slide + fade in parallel
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, []);

  // Format the ISO timestamp into a human-readable string
  const formatTime = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  // Build initials for the avatar from the name
  const getInitials = (name) => {
    if (!name) return '?';
    const parts = name.trim().split(' ');
    return parts
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  };

  return (
    <Animated.View
      style={[
        styles.card,
        isNew && styles.cardNew,
        {
          transform: [{ translateY: slideAnim }],
          opacity: fadeAnim,
        },
      ]}
    >
      {/* Avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(lead.name)}</Text>
      </View>

      {/* Lead Details */}
      <View style={styles.details}>
        <View style={styles.headerRow}>
          <Text style={styles.name}>{lead.name || 'Unknown'}</Text>
          {isNew && (
            <View style={styles.newBadge}>
              <Text style={styles.newBadgeText}>NEW</Text>
            </View>
          )}
        </View>

        {!!lead.email && (
          <View style={styles.fieldRow}>
            <Text style={styles.fieldIcon}>✉️</Text>
            <Text style={styles.fieldValue}>{lead.email}</Text>
          </View>
        )}

        {!!lead.phone && (
          <View style={styles.fieldRow}>
            <Text style={styles.fieldIcon}>📞</Text>
            <Text style={styles.fieldValue}>{lead.phone}</Text>
          </View>
        )}

        <Text style={styles.timestamp}>
          {formatTime(lead.createdTime || lead.receivedAt)}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: '#1E1E2E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1,
    borderColor: '#2A2A3E',
  },
  cardNew: {
    borderColor: '#7C6AF7',
    shadowColor: '#7C6AF7',
    shadowOpacity: 0.5,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#7C6AF7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  details: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  newBadge: {
    backgroundColor: '#7C6AF7',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  newBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  fieldIcon: {
    fontSize: 12,
    marginRight: 6,
  },
  fieldValue: {
    color: '#A0A0B8',
    fontSize: 13,
    flex: 1,
  },
  timestamp: {
    color: '#5A5A7A',
    fontSize: 11,
    marginTop: 6,
  },
});

export default LeadCard;
