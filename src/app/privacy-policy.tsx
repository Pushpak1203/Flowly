import React from 'react';
import { LegalDocumentScreen } from '../components/LegalDocumentScreen';
import { PRIVACY_POLICY_DOC } from '../content/legal';

export default function PrivacyPolicyScreen() {
  return <LegalDocumentScreen doc={PRIVACY_POLICY_DOC} />;
}
