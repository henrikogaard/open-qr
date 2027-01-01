import { getBooleanSetting, getNumberSetting, getSetting } from './settings';
import { pickProvider } from './mail';
import { isHostedOpenQR } from '$lib/public-analytics';

export interface TermsContext {
  version: string;
  brandName: string;
  operator: string;
  contactEmail: string;
  publicBaseUrl: string;
  mailProvider: ReturnType<typeof pickProvider>;
  staleAccountDays: number;
  threatChecks: boolean;
  plausibleEnabled: boolean;
  plausibleDomain: string;
}

export function getTermsContext(): TermsContext {
  return {
    version: getSetting('TERMS_VERSION', '2026-05-26'),
    brandName: getSetting('BRAND_NAME', 'Open-QR'),
    operator: getSetting('TERMS_OPERATOR', '').trim(),
    contactEmail: getSetting('TERMS_CONTACT_EMAIL', '').trim(),
    publicBaseUrl: getSetting('PUBLIC_BASE_URL', '').trim(),
    mailProvider: pickProvider(),
    staleAccountDays: getNumberSetting('PURGE_STALE_USERS_DAYS', 30),
    threatChecks: getBooleanSetting('ENABLE_THREAT_INTEL', false),
    plausibleEnabled: getBooleanSetting('ENABLE_PLAUSIBLE', false),
    plausibleDomain: getSetting('PLAUSIBLE_DOMAIN', '').trim()
  };
}

export interface TermsSection {
  id?: string;
  providerRegisterUrl?: string;
  heading: string;
  body: string[];
}

export function termsOperator(ctx: TermsContext, hostname: string): string {
  return isHostedOpenQR(hostname)
    ? 'Ogard Labs AS (Norwegian organisation number 938 990 948)'
    : ctx.operator;
}

/**
 * Renders the Terms-of-Use sections as plain structured data so the page can
 * render them with the design system. Fork operators wanting to add or change
 * clauses edit this file; the version string in settings should be bumped so
 * existing users get re-prompted to accept.
 *
 * Not legal advice. Operators should have these reviewed by a lawyer in
 * their own jurisdiction before going live with significant traffic.
 */
export function getTermsSections(ctx: TermsContext, hostname: string): TermsSection[] {
  const hosted = isHostedOpenQR(hostname);
  const pageCounts = ctx.plausibleEnabled && ctx.plausibleDomain === hostname && !!hostname;
  const mailService = ctx.mailProvider === 'resend' && !hosted ? 'Resend' : 'The configured email provider';
  const who = termsOperator(ctx, hostname) || 'the operator of this instance';
  const contact = ctx.contactEmail
    ? `at ${ctx.contactEmail}`
    : 'via the contact channels published by the operator';

  return [
    {
      heading: '1. Scope of this document',
      body: [
        `These Terms govern your use of the hosted ${ctx.brandName} service ("the Service") operated by ${who}. They do not govern the underlying Open-QR software, which is released under the MIT license and may be freely used, modified, and self-hosted by anyone.`,
        'If you self-host your own instance of Open-QR, these Terms do not apply to you or to your users — your instance is governed by whatever terms you choose to publish (or none at all).',
        'Bug reports, security disclosures, and code contributions to the upstream project are governed by the project\'s LICENSE and any CONTRIBUTING file in the repository. Contributors retain ownership under the MIT license.'
      ]
    },
    {
      heading: '2. The Service',
      body: [
        `${ctx.brandName} lets you create links that redirect through the Service and static codes that carry their contents directly. For redirects, owners can view scan statistics and set an expiry or a password. Test the destination before printing a code.`,
        'Where creation without signing in is enabled, you can claim eligible codes by signing in with the same browser while its claim cookie is present. Other people using that browser may be able to claim them too. If you lose the cookie we may be unable to verify ownership.'
      ]
    },
    {
      heading: '3. Who may use it',
      body: [
        'To create an account, you must be at least the age of digital consent where you live and have any other required permission from a parent or guardian. The operator removes accounts known to be below the minimum age.',
        'You confirm that you have the legal capacity to enter into these Terms — for an organisation, that you are authorised to bind it.'
      ]
    },
    {
      heading: '4. Your content remains yours',
      body: [
        'You keep your rights in the material you provide. You authorise the processing needed to generate and store the code, serve its contents, check links for abuse and provide the statistics and integrations described here. Only use material you are entitled to share. Tell people about any scan tracking or onward sharing you arrange.'
      ]
    },
    {
      heading: '5. Acceptable use — what you may NOT encode',
      body: [
        'You agree not to encode targets that link to, host, advertise, or facilitate any of the following:',
        '• Child sexual abuse material (CSAM) or any sexualised content involving minors.',
        '• Malware, exploits, ransomware, droppers, credential stealers, or links into command-and-control infrastructure.',
        '• Phishing, brand impersonation, fake login pages, or any attempt to deceive the scanner about the destination.',
        '• Fraud, scams, fake support lines, romance scams, investment schemes, "pig butchering", or other deception for financial gain.',
        '• Sale or trade of regulated goods without legal authorisation: controlled substances, prescription drugs, firearms, ammunition, explosives, human remains, endangered species.',
        '• Counterfeit goods, pirated software/media, or material that infringes someone else\'s intellectual property.',
        '• Incitement to violence, terrorism, or serious self-harm; threats; doxxing; targeted harassment.',
        '• Non-consensual intimate imagery ("revenge porn") and similar privacy violations.',
        '• Spam, unsolicited bulk advertising, or link laundering for SEO/affiliate fraud.',
        '• Anything else that is unlawful in the jurisdiction of the operator or of the scanner.',
        'Adult content involving consenting adults is not categorically prohibited but may be restricted by the operator on a per-instance basis.'
      ]
    },
    {
      id: 'privacy',
      ...(hosted ? { providerRegisterUrl: 'https://ogardlabs.no/legal/subprocessors/#openqr' } : {}),
      heading: '6. What is collected, and how long it is kept',
      body: [
        'Live previews send the selected content to the server to render the image. The generator skips live previews for Wi-Fi and sends network details only when you generate the code. Creating a code also saves its contents, including the destination or static data, settings and any owner or claim reference. A static code can contain contact details or a Wi-Fi password. Anyone with the image can read it. The short link can also display the contents. Keep secrets and sensitive personal information out of codes.',
        ...(hosted ? [
          'Reading a static QR image does not contact OpenQR. Opening a dynamic link sends a request to us, even without an account. We automatically log the code, time, selected destination variant, broad device type and country if available when redirecting you. Automated requests can also appear in the log.',
          'We store a keyed hash of the IP address and a hash of the browser’s user-agent string. These can link visits across codes and over time. They are personal data. We count different IP hashes to estimate unique visits. One person can use several addresses and several people can share one. Our hosts also process connection details to deliver and secure the service.',
          'Code owners can see totals, recent scan times, countries and device types. They can download individual scans as a CSV with the short code, time, country and device class, including automated requests. Neither hash appears in this export. A time or a code shared with very few people can identify a visitor.',
          'Your browser contacts the destination separately. That site receives your IP address and applies its own privacy rules. The creator’s acceptance does not give consent for visitors. Website statistics are separate from scan reports.'
        ] : [
          'Scanning a static image directly does not call our redirect service. On a URL redirect, the scan log records time, an IP address hash keyed to the installation, a browser identifier hash, broad device type, country if provided by the proxy, and any selected variant. These values can link visits. They are not anonymous. Hosting systems can separately process IP addresses, URLs and browser details for delivery and security.',
          'The owner can see totals, estimated unique visits and recent scan times with country and device type. The destination site receives a separate request from your browser, including your IP address, and applies its own privacy rules.',
        ]),
        'For accounts we store email, terms acceptance, preferences, hashes of login codes, session identifiers and API keys, and up to 250 characters of browser information per session. Configured webhooks include a delivery address, signing secret and delivery status.',
        'Scan records stay with the code until deletion. Expiry stops redirects but does not delete the records. Deleting a code removes its scan log from the active database. Copies already printed, downloaded or sent to other systems can remain. Login sessions expire after 30 days and single-use login codes after 10 minutes. The cleanup job removes expired sessions and used or expired login codes.',
        ctx.staleAccountDays > 0
          ? `The cleanup job also removes non-admin accounts created more than ${ctx.staleAccountDays} days ago if they have no QR codes, API keys, sessions or pending login codes.`
          : 'Automatic cleanup of empty accounts is disabled on this instance.',
        ...(hosted ? [
          'Changing the reporting period does not delete records. Scan records have no automatic time limit. We retain codes, including guest codes, until deleted. Losing the claim cookie does not remove a code. Contact us for help with removal. We keep account details until the account is deleted.',
          'A code owner can set up a webhook to send each scan classified as human to a server they choose. It receives the short code, full destination URL, variant label if available, time, country if available and device class. A destination can contain identifying information. The owner controls any copies they keep or forward.',
          'If someone includes your details in a code, we receive them from that creator. A person who reports abuse can also provide information about you. If you publish a code, you can explain tracking and sharing before people follow it by placing a short notice, your contact details and a link to this page beside it.'
        ] : [
          'When a code owner enables a scan webhook, their endpoint receives the short code, destination URL, variant (if any), time, country (when available) and device class for a human scan.'
        ]),
        'An abuse report includes the destination, reason, description and optional email. Reports can outlast a code. Retention depends on investigation, repeat abuse and any legal claims. Technical logs may be needed to diagnose failures or investigate incidents. Neither has a fixed deletion period in the app.',
        ctx.mailProvider === 'console'
          ? 'Login codes are written to the operator’s console for delivery when email is not configured.'
          : `${mailService} receives the recipient address and login-code email for delivery.`,
        'If you opt into an available weekly digest, the email service also handles scan counts, short codes and top destination URLs. You can turn digests off.',
        ...(ctx.threatChecks ? ['External threat checks may send the full destination URL to Google Web Risk, URLhaus or PhishTank, depending on configuration. Spamhaus domain checks can share the hostname through DNS.'] : []),
        ...(hosted ? [
          'To display text, our pages ask your browser to load fonts from rsms.me and Google Fonts (fonts.googleapis.com and fonts.gstatic.com). These services can receive your IP address, browser details and the site address, including before any choice about website statistics. They may process requests outside the EEA.',
          'For the public terms page at openqr.xyz/terms, the host may total responses, bytes and response times by status to spot errors and measure use. Bots and reloads can count. These totals contain no IP addresses, full URLs or visitor IDs and need no extra browser request. This is separate from optional visits and QR scans.'
        ] : []),
        pageCounts
          ? `Plausible counts on ${ctx.plausibleDomain} are optional. See “Optional website statistics” below. This choice is separate from accepting the terms or generating a QR code.`
          : 'There are no third-party trackers, pixels, analytics SDKs, or advertising integrations. The Service does not profile users or make automated decisions that produce legal effects about you (GDPR Article 22).',
        `The data controller for this instance is ${who}${ctx.contactEmail ? ` (${ctx.contactEmail})` : ''}. Contact the operator for questions about how your data is handled.`,
        ...(hosted ? [
          'We run OpenQR in the EU/EEA, including Norway. Providers may run servers and databases and store, move or replicate account data, QR destinations, scan records and backups within this area. We may keep encrypted local copies on equipment we control for recovery and restore testing. Our target is to remove separate recovery copies within 30 days of copying. Older copies may remain.',
          'Webhook destinations chosen by code owners may be outside the EEA. Ask us about the countries and safeguards for transfers we arrange, including a copy of applicable standard contractual clauses.',
          ...(ctx.threatChecks ? ['Threat checks may send destination URLs outside the EEA.'] : []),
          ...(ctx.mailProvider === 'resend' ? ['Our email provider stores the recipient address, message content and delivery logs in the US, even when sent from the EU.'] : [])
        ] : [])
      ]
    },
    ...(pageCounts ? [{
      id: 'website-analytics',
      heading: 'Optional website statistics',
      body: [
        ...(hosted ? [
          `Since 1 January 2027, Plausible only runs if you agree. The choice is available on ${ctx.plausibleDomain} only. If “Site stats” is missing, this page sends no Plausible request.`
        ] : []),
        'You can use OpenQR without taking part. Only signed-out visitors to the home and terms pages can choose “Site stats” and then “Allow once”. This gives consent for this page view only. Ignoring the choice, closing it or choosing “No thanks” sends no Plausible request. Do Not Track and Global Privacy Control turn the choice off.',
        hosted
          ? 'Ogard Labs AS runs Plausible at analytics.ogard.cloud in Germany. We use the IP address and browser details to estimate daily visitors and their approximate country. The figures only cover visits where people agreed to be counted.'
          : 'The operator uses Plausible to estimate daily visitors and their approximate country from the IP address and browser details. Only visits where people agreed are counted. Ask the operator where the service runs and how long it keeps records.',
        'Only after you agree, the counter checks the referring address in your browser. It sends the public page address and one category (search, social, this site, other or direct/unknown). It leaves out the referring address and domain, query parameters, fragments, form values, QR contents and account details. Login, dashboard, report and QR redirect pages are excluded.',
        'The counter uses no cookies or browser storage. It does not remember choices or measure scrolling or time on the page. Your choice is confirmed even if the browser gets no receipt. We never retry.',
        `To withdraw consent for any remaining processing, contact the operator ${contact}. This does not undo processing that already took place.`,
        ...(hosted ? [
          'This site previously counted visits automatically. Older records may include referring sites.',
          'We have set Plausible events, sessions and technical request counts to expire after 90 days. Deletion runs in the background and can take longer. Backups expire separately.'
        ] : [])
      ]
    }] : []),
    {
      heading: '7. Cookies and local storage',
      body: [
        'Signing in sets the auth_session cookie for up to 30 days. Making a code without signing in can set openqr_claims for 90 days. A successful password check sets a cookie for that link for 10 minutes. Blocking these cookies can prevent sign-in, claiming or opening protected links.',
        'This browser can remember terms acceptance, theme and dashboard choices, and a draft of the selected content type, including URLs or contact details. Drafts exclude Wi-Fi network details and redirect passwords. Older drafts may contain Wi-Fi passwords until you reopen the generator or clear site data. Drafts can survive sign-out. Clear the form on a shared device. Clearing site data also removes your claim cookie. Neither action deletes codes saved on the server.'
      ]
    },
    {
      heading: '8. Your rights under the GDPR / UK GDPR',
      body: [
        'If you are in the EU, EEA, UK, or another jurisdiction with comparable data-protection law, you have the right to:',
        '• Access your personal data and receive a copy of it.',
        '• Rectify inaccurate personal data.',
        '• Ask for deletion of data or your account. Signed-in owners can delete individual codes from the dashboard.',
        '• Restrict or object to processing based on legitimate interest (see section 9).',
        '• Receive data in a portable, machine-readable format where applicable.',
        '• Withdraw consent at any time, where processing is based on consent. Withdrawal does not affect lawfulness of processing carried out before withdrawal.',
        '• Complain to your local data protection authority.' + (hosted ? ' In Norway you can contact Datatilsynet at www.datatilsynet.no.' : ''),
        'To exercise any of these rights, contact the operator ' + contact + '.'
      ]
    },
    {
      heading: '9. Legal basis (EU / UK users)',
      body: [
        'We process account and code details to provide requested features under the contract with the creator, including sign-in, code delivery, integrations and optional digests (Article 6(1)(b)).',
        ...(hosted ? [
          'We rely on legitimate interests to route visitors to the selected destination and provide scan statistics (Article 6(1)(f)). Code owners use reports, exports and optional webhook deliveries to measure use and compare destinations. A creator’s contract is not a contract with the person following the link.'
        ] : [
          'We have legitimate interests in routing visits, understanding use and providing code owners with scan statistics (Article 6(1)(f)). We use derived identifiers and coarse categories in the scan log. You may object even without an account. The short code and approximate scan time help us investigate.',
        ]),
        'We also rely on legitimate interests in preventing abuse and protecting visitors when reviewing reports, applying blocklists and checking links (Article 6(1)(f)).',
        ...(hosted ? [
          'We rely on our legitimate interests in answering support requests and resolving complaints (Article 6(1)(f)). Google Workspace handles your email address, message and any files you send for support. This may involve processing in the US. We keep these while answering you or dealing with a related claim. If a specific law requires us to keep or disclose data, Article 6(1)(c) applies.',
          'We need your email to send a sign-in code. Without it you cannot sign in. Creating a QR code requires its contents. You do not need an account to follow a link or contact us. We make no automated decisions that have legal or similarly significant effects on you.',
          'Our legitimate interests include delivering readable pages and keeping the service available (Article 6(1)(f)). You can object to the processing for response totals.'
        ] : []),
        ...(pageCounts ? ['We rely on your consent for optional website statistics (Article 6(1)(a)).'] : [])
      ]
    },
    ...(hosted ? [{
      id: 'object',
      heading: 'Your right to object, including to scan reporting',
      body: [
        `When we rely on legitimate interests, you can object at any time for reasons related to your situation. Email us ${contact}. You do not need an account. For a scan, the short code and approximate time can help us find a record. Please do not send passwords or private link contents.`,
        'We will stop the processing you object to unless we demonstrate compelling legitimate grounds that override your interests, rights and freedoms, or need it for legal claims. You can ask us to restrict processing while we check. We may need enough information to distinguish your visit from someone else’s.'
      ]
    }] : []),
    {
      heading: '10. Operator rights and changes',
      body: [
        'The operator may restrict codes or accounts while investigating abuse and may remove them if they violate these Terms or an authority requires removal.',
        'Where legally required the operator may disclose information to authorities. Contact the operator if you believe a restriction was applied in error.',
        'For material changes, the operator updates the acceptance version. The generator asks you to accept the new version before creating a new code. You may stop using the service and contact the operator about deletion.'
      ]
    },
    {
      heading: '11. Disclaimer and liability',
      body: [
        'The Service is provided "as is" and "as available", without warranty of any kind, express or implied. You use it at your own risk.',
        'To the maximum extent permitted by law, the operator is not liable for indirect, incidental, consequential, or punitive damages arising from your use of or inability to use the Service. Nothing in these Terms limits or excludes liability that cannot be limited or excluded under applicable law — including any non-waivable rights you have under the GDPR, UK GDPR, or analogous statutes.',
        'You are solely responsible for the destinations you encode and for ensuring you have the right to do so.'
      ]
    },
    {
      heading: '12. Governing law',
      body: [
        'These Terms are governed by the laws of the jurisdiction in which the operator is established, without regard to its conflict-of-laws principles. Mandatory consumer-protection rules in your country of residence still apply.',
        'The open-source software itself is licensed under the MIT license — its use is governed by that license, not by the law of any particular operator\'s jurisdiction.'
      ]
    }
  ];
}
