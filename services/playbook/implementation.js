'use strict';

function pageText(page) {
  return String(page?.text || page?.excerpt || '');
}

function findPage(pages, pattern) {
  return (pages || []).find((page) => pattern.test(page.url || ''));
}

function procedure(fields) {
  return {
    product: fields.product,
    feature: fields.feature,
    supported_operation: fields.supported_operation,
    menu_or_configuration_path: fields.menu_or_configuration_path || null,
    prerequisites: fields.prerequisites || [],
    required_permissions: fields.required_permissions || 'A person reviews and completes the consequential action.',
    setup_instructions: fields.setup_instructions || [],
    expected_result: fields.expected_result,
    limitations: fields.limitations || [],
    human_approval: fields.human_approval || 'A person reviews the draft and completes the ledger write.',
    validation: fields.validation || [],
    source_url: fields.source_url,
    verification_status: 'documentation_retrieved',
  };
}

function extractImplementationFacts(pages) {
  const facts = [];
  const qbo = findPage(pages, /enter-bills-record-bill-payments-quickbooks-online/i)
    || findPage(pages, /quickbooks\.intuit\.com\/learn-support\/.*bill/i);
  const qboText = pageText(qbo);
  if (qbo && /all apps/i.test(qboText) && /upload from computer/i.test(qboText)) {
    const steps = [
      'Open the intended QuickBooks Online company.',
      'Go to All apps, then Expenses & Bills, then Bills.',
      'From the Add bill dropdown, select Upload from computer.',
      'Upload one PDF, JPEG, JPG, GIF, or PNG bill.',
      'Review and verify the suggested fields before a person saves the bill.',
    ];
    if (/for review/i.test(qboText)) {
      steps.push('Open the For review tab for uploaded bills and confirm no bill is saved before approval.');
    }
    if (/save and close/i.test(qboText)) {
      steps.push('After approval, the authorized person selects Save and Close.');
    }
    facts.push(procedure({
      product: 'QuickBooks Online',
      feature: 'Native bill upload',
      supported_operation: 'Upload an unpaid supplier bill for review',
      menu_or_configuration_path: 'All apps → Expenses & Bills → Bills → Add bill → Upload from computer',
      prerequisites: ['An authorized non-production company', 'The company plan and poster role recorded'],
      setup_instructions: steps,
      expected_result: 'A reviewable unpaid bill draft. No accounts-payable row exists until a person saves it.',
      limitations: ['Documentation is not proof of this customer account.', 'A paid expense is not an unpaid supplier bill.'],
      validation: ['Confirm no ledger row before approval', 'Confirm exactly one unpaid Bill after a person saves it'],
      source_url: qbo.url,
    }));
  }

  const autoUpload = findPage(pages, /help\.autoentry\.com\/.*upload-invoices/i);
  const autoPublish = findPage(pages, /help\.autoentry\.com\/.*publish-an-invoice/i);
  const autoUploadText = pageText(autoUpload);
  const autoPublishText = pageText(autoPublish);
  const autoTrial = findPage(pages, /help\.autoentry\.com\/.*free-trial/i);
  const autoTrialText = pageText(autoTrial);
  if (autoUpload && /purchases/i.test(autoUploadText) && /inbox|review/i.test(autoUploadText)) {
    const steps = [];
    if (autoTrial && /try for free/i.test(autoTrialText) && /25 free credits/i.test(autoTrialText)) {
      steps.push('Visit the AutoEntry sign-up page and click Try for Free. The official help page says no credit card is required to start the trial.');
    }
    steps.push(
      'Upload the purchase invoice to the AutoEntry Purchases folder, or use the company email-in address if that path is already approved.',
      'If line items are required, enable Capture line items before upload.',
      'Wait until the item appears for review. Do not publish from an unattended setting.',
      'Review the extracted fields in the Inbox against the source document.',
    );
    if (autoPublish && /quickbooks online/i.test(autoPublishText) && /publish/i.test(autoPublishText)) {
      steps.push('Code vendor, category, and tax.');
      steps.push('A person selects Publish only after review. Leave auto-publish off.');
    }
    facts.push(procedure({
      product: 'AutoEntry',
      feature: 'Purchase invoice capture and review',
      supported_operation: 'Upload, review, and publish a purchase invoice',
      menu_or_configuration_path: 'AutoEntry Purchases folder → Inbox review → Publish',
      prerequisites: ['QuickBooks Online plan that can publish unpaid bills', 'Auto-publish left off'],
      setup_instructions: steps,
      expected_result: 'A reviewed purchase invoice published only after a person acts.',
      limitations: [
        'A summary document with multiple invoices cannot be split into separate invoices.',
        'Simple Start cannot publish an unpaid bill.',
      ],
      validation: ['Confirm the item stays in review before publish', 'Confirm one unpaid Bill after a person publishes'],
      source_url: autoUpload.url,
    }));
  }

  const dext = findPage(pages, /help\.dext\.com\/.*publish-documents-from-dext/i);
  const dextText = pageText(dext);
  const dextPricing = findPage(pages, /dext\.com\/.*partner\/pricing/i);
  const dextPricingText = pageText(dextPricing);
  if (dext && /publish to/i.test(dextText) && /bill/i.test(dextText)) {
    const steps = [];
    if (dextPricing && /14-day trial/i.test(dextPricingText)) {
      steps.push('If a practice trial is needed, start the published 14-day trial from the Dext practice pricing page. Do not treat a trial as a purchase.');
    }
    steps.push(
      'Open the item in the Costs inbox.',
      'Set Publish to as Bill.',
      'A person selects Publish only after review.',
      'Confirm the item appears in QuickBooks Online as a bill waiting to be paid.',
    );
    facts.push(procedure({
      product: 'Dext',
      feature: 'Publish to Bill',
      supported_operation: 'Publish an unpaid cost item as a QuickBooks Online bill',
      menu_or_configuration_path: 'Costs inbox → open the item → Publish to = Bill → Publish',
      prerequisites: ['QuickBooks Online plan that shows Bill in Publish to', 'A written practice quote before any purchase'],
      setup_instructions: steps,
      expected_result: 'One unpaid bill waiting to be paid, created only after a person publishes.',
      limitations: ['Simple Start hides Bill and allows only Cash, Check, or Credit card.'],
      validation: ['If Bill is missing, stop and record the Simple Start restriction', 'Confirm no publish before review'],
      source_url: dext.url,
    }));
  }

  const hubdoc = findPage(pages, /hubdoc\.com\/quickbooks/i);
  const hubdocText = pageText(hubdoc);
  if (hubdoc && /automatically/i.test(hubdocText)) {
    facts.push(procedure({
      product: 'Hubdoc',
      feature: 'QuickBooks publish',
      supported_operation: 'Held later. Do not start a write-enabled trial until a hold setting is shown.',
      menu_or_configuration_path: null,
      prerequisites: ['Documented no-auto-publish or hold setting'],
      setup_instructions: [
        'Do not connect Hubdoc for ledger writes while automatic publish remains the documented behavior.',
        'If a hold setting is later shown, prove that a pending item causes no ledger change before any publish test.',
      ],
      expected_result: 'No Hubdoc ledger write during the current pilot.',
      limitations: ['The official QuickBooks page documents automatic publish.'],
      validation: ['Keep Hubdoc on the later list until a human hold is proven'],
      source_url: hubdoc.url,
    }));
  }

  return facts;
}

module.exports = { extractImplementationFacts };
