import React from 'react';
import { LegalDocumentScreen } from '../components/LegalDocumentScreen';
import { MEDICAL_DISCLAIMER_DOC } from '../content/legal';

export default function MedicalDisclaimerScreen() {
  return <LegalDocumentScreen doc={MEDICAL_DISCLAIMER_DOC} />;
}
