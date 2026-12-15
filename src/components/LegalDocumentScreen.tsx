import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TopBar } from './TopBar';
import { LegalDocument } from '../content/legal';
import { palette, radii, shadows, spacing, typography } from '../theme/tokens';

interface LegalDocumentScreenProps {
  doc: LegalDocument;
  backLabel?: string;
}

export function LegalDocumentScreen({ doc }: LegalDocumentScreenProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <TopBar mode="back" title={doc.title} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.metaCard}>
          <Text style={[styles.metaBadge, { fontFamily: typography.fontFamily.bold }]}>
            Version {doc.version} • Effective {doc.effectiveDate}
          </Text>
          <Text style={[styles.intro, { fontFamily: typography.fontFamily.regular }]}>
            {doc.intro}
          </Text>
        </View>

        {doc.sections.map((section) => (
          <View key={section.id} style={styles.card}>
            <Text
              accessibilityRole="header"
              style={[styles.heading, { fontFamily: typography.fontFamily.bold }]}
            >
              {section.heading}
            </Text>
            {section.paragraphs.map((p, idx) => (
              <Text
                key={idx}
                style={[styles.body, { fontFamily: typography.fontFamily.regular }]}
              >
                {p}
              </Text>
            ))}
            {section.bullets?.length ? (
              <View style={styles.bulletList}>
                {section.bullets.map((b, idx) => (
                  <View key={idx} style={styles.bulletRow}>
                    <View
                      style={styles.bulletDot}
                      accessible={false}
                      importantForAccessibility="no-hide-descendants"
                    />
                    <Text
                      style={[
                        styles.bulletText,
                        { fontFamily: typography.fontFamily.regular },
                      ]}
                    >
                      {b}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.surface,
  },
  scroll: {
    paddingHorizontal: spacing.margin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  metaCard: {
    backgroundColor: palette.primaryFixed,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
  },
  metaBadge: {
    ...typography.labelMd,
    color: palette.onPrimaryFixedVariant,
  },
  intro: {
    ...typography.bodyMd,
    color: palette.onPrimaryFixedVariant,
    lineHeight: 21,
  },
  card: {
    backgroundColor: palette.surfaceContainerLowest,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 8,
    ...shadows.card,
  },
  heading: {
    ...typography.headlineSm,
    color: palette.primary,
  },
  body: {
    ...typography.bodyMd,
    color: palette.onSurface,
    lineHeight: 22,
  },
  bulletList: {
    gap: 8,
    marginTop: 2,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  bulletDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: palette.primary,
    marginTop: 8,
  },
  bulletText: {
    flex: 1,
    ...typography.bodyMd,
    color: palette.onSurface,
    lineHeight: 22,
  },
});
