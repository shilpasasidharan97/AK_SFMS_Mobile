import React from 'react';
import { PhasePlaceholder } from '../../src/components/ui/PhasePlaceholder';

export default function PartiesTabScreen() {
  return (
    <PhasePlaceholder
      title="Customers & Vendors"
      phaseLabel="Phase 3 — Coming Soon"
      description="Modern fintech Khata ledger with segmented Customers/Vendors view and 1-tap Collect & Pay actions."
      highlights={[
        'Receivable vs Payable hero summary with instant search & filters',
        'Contact cards with initials avatar, due badge & quick Collect/Pay pill',
        'Chronological statement timeline with sticky bottom action bar',
      ]}
    />
  );
}
