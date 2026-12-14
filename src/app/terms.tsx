import React from 'react';
import { LegalDocumentScreen } from '../components/LegalDocumentScreen';
import { TERMS_OF_SERVICE_DOC } from '../content/legal';

export default function TermsScreen() {
  return <LegalDocumentScreen doc={TERMS_OF_SERVICE_DOC} />;
}
