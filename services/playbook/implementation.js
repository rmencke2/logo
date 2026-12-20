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

  const gmail = findPage(pages, /support\.google\.com\/mail\/answer\/9259768/i);
  const gmailText = pageText(gmail);
  if (gmail && /draft/i.test(gmailText) && /save/i.test(gmailText)) {
    facts.push(procedure({
      product: 'Gmail',
      feature: 'Draft before send',
      supported_operation: 'Save a reply draft for a person to send',
      menu_or_configuration_path: 'Gmail Drafts. A person opens the draft and sends it.',
      prerequisites: ['A person remains the sender', 'No automatic send'],
      setup_instructions: [
        'Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.',
        'A person reviews the draft against the source record.',
        'A person sends the message. Do not enable an automatic send.',
      ],
      expected_result: 'A saved draft. No customer message leaves until a person sends it.',
      limitations: ['Documentation is not proof of this customer mailbox.'],
      human_approval: 'A person reviews the draft and sends the reply.',
      validation: ['Confirm the message stays in Drafts before send', 'Confirm a person is the sender'],
      source_url: gmail.url,
    }));
  }

  const inbox = findPage(pages, /intercom\.com\/help\/.*inbox-explained/i)
    || findPage(pages, /intercom\.com\/help\/.*6258745/i);
  const inboxText = pageText(inbox);
  const copilot = findPage(pages, /intercom\.com\/help\/.*ai-features-available-in-the-inbox/i)
    || findPage(pages, /intercom\.com\/help\/.*6955446/i);
  const copilotText = pageText(copilot);
  if (inbox && /reply/i.test(inboxText)) {
    const steps = [
      'Open the conversation in the Intercom Inbox.',
      'Prepare the reply in the Inbox composer. Do not send it yet.',
    ];
    if (copilot && /copilot/i.test(copilotText) && /draft/i.test(copilotText)) {
      steps.push('Leave Copilot off for the first dry run. Validate Copilot separately, and only then review a Copilot draft against the source article before any send.');
    }
    steps.push('A person sends the reply. Leave automatic customer answers off.');
    facts.push(procedure({
      product: 'Intercom',
      feature: 'Inbox reply draft',
      supported_operation: 'Draft a support reply for a person to send',
      menu_or_configuration_path: 'Intercom Inbox → open the conversation → composer → person sends',
      prerequisites: ['A named sender', 'Automatic customer replies left off'],
      setup_instructions: steps,
      expected_result: 'A reviewable draft in the Inbox. No customer reply is sent until a person acts.',
      limitations: ['The Inbox page documents replies and Copilot drafts. It does not prove this workspace setting.'],
      human_approval: 'A person reviews the draft and sends the reply.',
      validation: ['Confirm no send before approval', 'Confirm refund or payment-data requests stay in the exception queue'],
      source_url: inbox.url,
    }));
  }

  const notionSearch = findPage(pages, /notion\.com\/help\/search/i);
  const notionText = pageText(notionSearch);
  if (notionSearch && /search/i.test(notionText)) {
    facts.push(procedure({
      product: 'Notion',
      feature: 'Workspace search',
      supported_operation: 'Search existing pages for the approved answer',
      menu_or_configuration_path: 'Notion search for pages and content',
      prerequisites: ['An allowlisted workspace or page set', 'No payment data in the search prompt'],
      setup_instructions: [
        'Search the approved Notion pages for the customer question.',
        'Copy only the matching approved passage into the draft.',
        'If no approved page matches, stop and send the ticket to a person.',
      ],
      expected_result: 'A cited internal page, or an exception if no approved page matches.',
      limitations: ['Search documentation is not proof of this workspace content.'],
      human_approval: 'A person confirms the cited page before the reply is sent.',
      validation: ['Confirm the draft cites an approved page', 'Confirm payment data is absent from the prompt'],
      source_url: notionSearch.url,
    }));
  }

  const shopifyHelp = findPage(pages, /help\.shopify\.com\/.*(?:managing-orders|manage-orders)/i);
  const shopifyHelpText = pageText(shopifyHelp);
  const shopifyOrder = findPage(pages, /shopify\.dev\/docs\/api\/.*order/i);
  const shopifyText = pageText(shopifyOrder);
  const shopifyPathDocumented = Boolean(shopifyHelp
    && /shopify admin/i.test(shopifyHelpText)
    && /orders/i.test(shopifyHelpText)
    && /fulfillment status/i.test(shopifyHelpText)
    && /order details/i.test(shopifyHelpText));
  if ((shopifyOrder && /fulfillment_status/i.test(shopifyText)) || shopifyPathDocumented) {
    facts.push(procedure({
      product: 'Shopify',
      feature: 'Order status lookup',
      supported_operation: 'Read order and fulfillment status. Do not edit the order.',
      menu_or_configuration_path: shopifyPathDocumented
        ? 'Shopify admin → Orders → search the order → view order details and fulfillment status'
        : null,
      prerequisites: ['Read-only order access', 'Refunds and order edits stay with a person'],
      setup_instructions: [
        shopifyPathDocumented
          ? 'Open Orders in the Shopify admin. Search for the order by order number, customer name, or product details, then view the order details and fulfillment status.'
          : 'Look up the order in the current Shopify store. The official order resource documents fulfillment_status and financial_status.',
        'Copy only the status fields needed for the reply.',
        'Do not refund, edit, or cancel the order from this workflow.',
        shopifyPathDocumented
          ? 'Confirm the intended support role can open Orders and see status. Documentation is not account proof.'
          : 'If the Shopify admin path was not retrieved, record the path during the account check. Do not invent it.',
      ],
      expected_result: 'A status answer drafted from the order record. No order change.',
      limitations: shopifyPathDocumented
        ? ['The Help Center page documents the Orders page, search, and order details. It does not prove this store role can see those fields.', 'The same page also documents order edits. This workflow does not use that edit path.']
        : ['Shopify Help Center pages returned no retrieved admin path in this run.', 'Developer field names are not a support-person click path.'],
      human_approval: 'A person reviews the status reply and handles any refund or order edit.',
      validation: ['Confirm the reply matches the order status', 'Confirm no refund or order edit occurred'],
      source_url: shopifyPathDocumented ? shopifyHelp.url : shopifyOrder.url,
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
