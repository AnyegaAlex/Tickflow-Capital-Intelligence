import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import LegalDocumentBody from '@/components/legal/LegalDocumentBody';
import termsDocument from '@/legal/documents/terms.json';
import privacyDocument from '@/legal/documents/privacy.json';

const pages = [
  {
    slug: 'terms', title: 'Terms of Service', group: 'Core legal',
    intro: 'Draft terms for the hosted TickFlow Intelligence application, operated within the TickFlow Capital Limited group structure. These terms are not effective and require factual, legal and company approval.',
    sections: [
      ['Service and scope', ['TickFlow Intelligence is a software research application that may present market data, news-derived analysis, sentiment classifications, technical indicators, model outputs and related tools. The intended operating and contracting entity is TickFlow Capital Limited, a Kenyan private company, company number PVT-6Y1YWM6V.', 'These draft terms concern the hosted TickFlow Intelligence application only. They do not automatically govern the parent company website, TIES, the separate Tick-Flow macro research initiative, the public source repository, or separately contracted services. Each product or engagement requires its own accurate terms where applicable.', 'Company incorporation does not establish that a product is licensed, exempt or outside a financial regulatory regime. The actual service boundary remains subject to a written Kenyan legal assessment.']],
      ['Accounts and access', ['Users must provide accurate account information, protect their credentials and promptly report suspected unauthorised access.', 'Account eligibility, verification, security requirements, API access and account limits must be confirmed against the production service before these terms are approved.']],
      ['Permitted use and restrictions', ['Users must not misuse the service, interfere with its operation, bypass access controls, abuse APIs, or use the service unlawfully.', 'Specific scraping, automated access, redistribution, account-sharing and security-testing rules require product and legal approval.']],
      ['Research outputs and risk', ['Market analysis, sentiment, forecasts and opinion labels may be inaccurate, incomplete, delayed or unsuitable for a particular decision. They do not guarantee an outcome.', 'Read the Financial Disclaimer, Risk Disclosure, AI Disclosure and Market Data Disclaimer before relying on any output.']],
      ['Intellectual property and third-party rights', ['The public TickFlow Intelligence source repository is published under a separate MIT licence. That licence applies to material covered by it and does not automatically grant rights to hosted-service data, third-party content, model weights, datasets, trademarks or provider materials.', 'The company has not established a complete chain of title for every repository contribution or related project asset. Ownership, contributor assignments and third-party rights remain subject to the internal IP and licensing registers. No blanket company-ownership representation is made by this draft.']],
      ['Availability, liability and disputes', ['No service-level commitment, warranty, liability cap, indemnity or dispute mechanism is approved by this draft. Any limitation must preserve rights and liabilities that cannot lawfully be excluded.', 'These provisions require review by Kenyan commercial counsel and confirmation of the contracting entity, governing law, dispute forum and mandatory consumer rights.']],
      ['Changes and contact', ['Material changes, effective-date rules, notices and verified legal contact details must be completed before publication.']]
    ]
  },
  {
    slug: 'privacy', title: 'Privacy Policy', group: 'Core legal',
    intro: 'Draft privacy information for the hosted TickFlow Intelligence application only. It is separate from the parent-company marketing website privacy notice and is not yet effective.',
    sections: [
      ['Who is responsible', ['The intended operating entity and controller for account and service-use information is TickFlow Capital Limited, a Kenyan private company, company number PVT-6Y1YWM6V. The final controller/processor allocation must be checked against the actual data flows and any business-customer arrangements before approval.', 'This notice applies to the hosted TickFlow Intelligence application only. It does not cover the parent-company marketing website, TIES or other business lines. The company’s registered-office details and a monitored privacy-request mailbox must be confirmed before this notice becomes effective.']],
      ['Information that may be processed', ['Depending on the features used, the application may process account and authentication details, email verification status, profile and onboarding information, user preferences, watchlists, selected instruments, user-supplied settings, API access metadata, security events, support messages and subscription or communication preferences.', 'Profile information may include investment goals, trading experience or risk preferences where a user supplies them. The service may also process device, network, IP, diagnostic, error and analytics information. The exact fields, optionality and collection points must be verified against production.']],
      ['Purposes and legal grounds', ['Processing may be needed to provide accounts and requested features, maintain security, respond to support requests, meet legal obligations and operate optional analytics or communications.', 'The applicable lawful basis, purpose limitation and consent requirements must be documented for each processing activity before this policy is approved.']],
      ['Service providers and disclosures', ['Hosting, database, transactional email, monitoring, analytics and any market/news or inference provider may process information. Brevo is currently used for transactional email; the complete active provider list, legal entities, contractual roles, sub-processors, regions, retention settings and data fields must be confirmed against live accounts and executed terms.', 'A provider appearing in an internal register is not proof that it is active or that a required data-processing agreement is in force. No blanket statement is made that every provider has an approved contract.']],
      ['International transfers and retention', ['Some processing may occur outside Kenya. Each recipient, country, data category, purpose, transfer basis and safeguard must be documented and assessed before publication. Actual locations and transfer mechanisms remain subject to production and contract verification.', 'The intended application schedules have included account-deletion, audit-log and backup-retention periods, but these are not proof of completed production jobs. Retention periods, deletion workflows, backup expiry, provider retention and legal exceptions must be confirmed from production evidence and approved schedules.']],
      ['Your rights and complaints', ['Subject to applicable law and its conditions, data subjects may have rights to be informed, access personal data, request correction or deletion, object to or restrict processing, request portability where applicable, and withdraw consent where consent is the basis.', 'A verified, monitored privacy-request channel, identity-verification procedure, escalation process and statutory response workflow must be confirmed before publication. A data subject may also complain to the Office of the Data Protection Commissioner in Kenya.']],
      ['Security, incidents and changes', ['Technical and organisational safeguards are used, but no system can be guaranteed secure. Incident assessment and notification follow applicable law.', 'The approved policy version, effective date and material-change notice process remain to be completed.']]
    ]
  },
  {
    slug: 'financial-disclaimer', title: 'Financial Disclaimer', group: 'Product disclosures',
    intro: 'Explains the intended informational role of market research outputs. A disclaimer does not determine whether a product activity requires authorisation.',
    sections: [
      ['Research information, not a substitute for advice', ['The application presents software-generated market and company information for research and informational purposes. Unless separately authorised and agreed, it does not assess an individual customer’s complete financial circumstances or objectives.', 'The presence of buy, sell, hold or similar labels may affect the regulatory analysis regardless of disclaimer wording.']],
      ['No recommendation or solicitation', ['Do not interpret a data point, sentiment score, forecast, model output or example as a personal recommendation, offer, solicitation or instruction to transact.', 'The precise product boundary and wording require a Kenyan regulatory-perimeter opinion before launch.']],
      ['Independent assessment', ['Verify material information independently and consider advice from an appropriately authorised professional. You remain responsible for decisions and transactions you choose to make.']],
      ['Conflicts and limitations', ['Data, model, commercial and provider relationships may create limitations or conflicts that must be disclosed when relevant. The company must complete a conflicts assessment before this page is approved.']]
    ]
  },
  {
    slug: 'risk-disclosure', title: 'Risk Disclosure', group: 'Product disclosures',
    intro: 'Describes material risks associated with financial markets and reliance on analytical tools.',
    sections: [
      ['Market and investment risk', ['Prices can fall, gap or become volatile. You may lose some or all of the capital committed. Liquidity may disappear and a displayed price may not be executable.', 'Leverage, margin, derivatives and short selling can amplify losses and introduce additional operational and financing risks.']],
      ['Data and technology risk', ['Third-party information may be delayed, incomplete, revised or unavailable. Network, hosting, provider, software and security incidents may interrupt the service or affect outputs.']],
      ['Model and interpretation risk', ['Models can overfit, drift, misclassify language, misunderstand context or fail in market regimes not represented in their development data. Confidence values are not necessarily calibrated probabilities.']],
      ['Execution and user risk', ['Spreads, fees, taxes, slippage, market impact, partial fills, currency movements and user configuration can materially change outcomes.', 'Do not rely on a single output or invest money you cannot afford to lose.']]
    ]
  },
  {
    slug: 'cookies', title: 'Cookie and Analytics Policy', group: 'Core legal',
    intro: 'Describes browser storage and optional analytics. The live implementation must be tested before this draft is approved.',
    sections: [
      ['Essential storage', ['Essential cookies or browser storage may support authentication, security, session continuity and user-requested functionality.']],
      ['Optional analytics', ['The application contains a consent-management implementation intended to keep optional analytics disabled until an affirmative choice is recorded where consent is required. Users should be able to reject, change and withdraw their choice.', 'Local consent-flow tests have covered first visit, rejection, acceptance and withdrawal. Live analytics transport and vendor-dashboard settings, including any Vercel Web Analytics/Insights processing, remain to be verified before a definitive statement is made about which tools load or which data they transmit.']],
      ['Managing preferences', ['Use the application privacy-preferences control to review available choices. The implementation must be tested for accept, reject, customise, withdrawal and subsequent page loads.']],
      ['Third-party technologies', ['The final policy must identify each active technology, purpose, provider, storage duration and any international transfer. No unverified technology is represented as active by this draft.']]
    ]
  },
  {
    slug: 'data-processing', title: 'Data Processing Information', group: 'Core legal',
    intro: 'High-level information for customers and business users about processing roles and service-provider arrangements.',
    sections: [
      ['Processing roles', ['TickFlow Capital Limited is the intended controller for personal data used to register and administer TickFlow Intelligence user accounts, authenticate users, secure the application and operate its own service. This allocation must be confirmed against the actual purposes and data flows.', 'Where a future business customer uploads or directs processing of personal data on its behalf, TickFlow’s role may differ. The parties must assess controller/processor or joint-controller roles for each arrangement and document them contractually.']],
      ['Service providers', ['The internal processor register identifies hosting, database, transactional email, monitoring and analytics providers, including Brevo for transactional email. The current provider list, legal entities, locations, sub-processors, processing purposes, retention and signed contractual terms must be verified against production.']],
      ['Business customer arrangements', ['Where TickFlow processes personal data on behalf of a customer, a separate Data Processing Agreement may be required. It should address instructions, confidentiality, security, sub-processors, assistance, deletion, audits and transfers.']],
      ['Data rights and security', ['Requests, incidents, retention, deletion, audit support and security responsibilities must be allocated clearly between the parties and reflected in an executed data-processing agreement where required. A public information page is not a substitute for that agreement.']]
    ]
  },
  {
    slug: 'market-data', title: 'Market Data Disclaimer', group: 'Product disclosures',
    intro: 'Explains limitations of market and provider-supplied information. It does not grant redistribution rights.',
    sections: [
      ['Third-party sources', ['Market prices, fundamentals, indicators and related information may be obtained from external providers, exchanges or other sources. Availability and permitted use depend on the relevant provider agreement.']],
      ['Accuracy and freshness', ['Data may be delayed, incomplete, corrected, stale or unavailable. A timestamp or displayed value should not be assumed to be real-time or executable unless explicitly verified and labelled.']],
      ['Permitted use and redistribution', ['Access to information through the application does not grant a user the right to copy, redistribute, resell, publish or create a competing data service from provider content.', 'Provider-by-provider commercial display, derived-data, storage, API and redistribution permissions remain subject to written clearance.']],
      ['Attribution and corrections', ['Source names, attribution, disclaimers and correction notices will be provided where required by applicable agreements. The final provider-specific attribution schedule remains to be completed.']]
    ]
  },
  {
    slug: 'methodology', title: 'Research Methodology and Limitations', group: 'Product disclosures',
    intro: 'Describes the research process at a high level and the validation evidence required before specific methodology claims are made.',
    sections: [
      ['Research inputs', ['The system may combine market data, news records, sentiment classifications, technical indicators and statistical or machine-learning outputs. Exact production inputs vary by feature and must be documented.']],
      ['Processing and outputs', ['Inputs may be normalised, transformed, scored and combined into analytical views or forecasts. The exact formula, model version, time horizon and data vintage should accompany material research claims where practicable.']],
      ['Validation standard', ['Claims should be supported by reproducible datasets, point-in-time splits, leakage controls, baselines, appropriate metrics, sample sizes and independent review.', 'Random splits are not automatically appropriate for time-dependent market data. Out-of-sample and walk-forward evaluation should be used where suitable.']],
      ['Limitations', ['Historical relationships can change. Data survivorship, revisions, missing observations, selection bias, look-ahead leakage, transaction costs and regime shifts can materially affect results.']],
      ['Methodology updates', ['Material changes to data, models, transformations or evaluation methods should be versioned and documented. A public methodology statement must match the actual deployed system.']]
    ]
  },
  {
    slug: 'ai-disclosure', title: 'AI and Automated Analysis Disclosure', group: 'Product disclosures',
    intro: 'Explains the use and limitations of automated statistical and machine-learning analysis.',
    sections: [
      ['Automated analysis', ['TickFlow Intelligence may use software models and statistical methods to classify financial-news sentiment, calculate scores, analyse market-price history and produce forecasts, confidence values, explanations or recommendation-style labels. The presence of such functionality must be assessed against the actual production feature set.']],
      ['Model limitations', ['Models can make mistakes, misunderstand language, rely on incomplete data, perform inconsistently or fail in unusual market conditions. Outputs should be independently checked.']],
      ['Confidence and explanations', ['A confidence score is an internal model or scoring measure unless specifically documented and validated as a calibrated probability. It is not automatically the probability of a correct forecast or a profitable trade.']],
      ['Model identity and human review', ['The production model inventory, checkpoint revisions, data provenance, inference provider, model licences and human-review arrangements must be verified before model-specific claims are published.', 'The repository contains references to both ProsusAI/finbert and a separate DistilBERT sentiment checkpoint. Their identities, deployed versions and active production paths must not be conflated. No claim is made that a human reviews every output.']],
      ['Personal data and automated decisions', ['The company must assess whether any output profiles users or produces legal or similarly significant effects, and document applicable safeguards and rights before enabling such processing.']]
    ]
  },
  {
    slug: 'performance-disclosure', title: 'Performance and Backtesting Disclosure', group: 'Product disclosures',
    intro: 'Sets expectations for historical metrics, model evaluation and hypothetical results.',
    sections: [
      ['No guarantee', ['Past performance, historical accuracy, simulations, backtests and examples do not guarantee future results.']],
      ['Hypothetical results', ['Backtests may differ materially from live outcomes because they depend on assumptions, data quality, execution rules, costs, liquidity and the period selected. Hypothetical results do not reflect all real-world constraints.']],
      ['Accuracy claims', ['Any accuracy or performance claim must identify the model version, target definition, evaluation period, dataset, sample size, metric, baseline and whether the result is genuinely out of sample.', 'Unverified claims, including the historical 85% FinBERT accuracy statement identified in internal documentation, must not be marketed until reproduced and independently reviewed.']],
      ['Costs and execution', ['Spread, commissions, taxes, slippage, financing, market impact and unavailable liquidity may reduce or eliminate apparent returns.']],
      ['Corrections', ['Material errors in published metrics should be corrected transparently, with the affected version and correction date recorded.']]
    ]
  },
  {
    slug: 'attribution', title: 'Third-Party Content and Attribution', group: 'Product disclosures',
    intro: 'Identifies the principles governing third-party data, content and attribution. Provider-specific credits must be verified.',
    sections: [
      ['External materials', ['The service may reference or display market data, news headlines, summaries, company information, model assets, open-source software and other third-party materials.']],
      ['Attribution', ['Attribution does not itself create permission to use, store, display or redistribute content. Each provider’s licence and attribution instructions must be checked.']],
      ['News and images', ['Headline, excerpt, summary, article text, publisher logo, thumbnail and image rights may differ. Permission for one field or use does not establish permission for another.']],
      ['Notices and corrections', ['Required copyright notices, source links, licence notices and correction procedures will be added after the relevant rights review is complete.']]
    ]
  },
  {
    slug: 'api-terms', title: 'API Terms of Use', group: 'Commercial and account',
    intro: 'Draft terms for API access. Endpoint scope, quotas, downstream data rights and enterprise commitments are not yet approved.',
    sections: [
      ['Access and credentials', ['API access may require an approved account and issued credentials. Users must keep credentials confidential, rotate compromised keys and promptly report unauthorised use.']],
      ['Permitted use', ['Access is limited to documented endpoints and purposes authorised by the applicable plan or written agreement. No implied right to redistribute provider data or build a competing data feed is granted.']],
      ['Rate limits and availability', ['Actual quotas, throttling behaviour, support hours, uptime commitments and service levels must be confirmed from deployed configuration and an approved commercial schedule. No SLA is created by this draft.']],
      ['Security and abuse', ['Users must not bypass authentication, probe or disrupt systems, exceed authorised limits, share credentials contrary to the agreement or attempt unauthorised access to other tenants.']],
      ['Data rights', ['API responses may contain third-party or provider-derived fields. Customer use, storage, display, export and redistribution rights depend on provider permissions and the applicable contract.']],
      ['Enterprise schedules', ['Enterprise access requires a signed agreement defining scope, pricing, quotas, support, security, data rights, liability, termination and any DPA or SLA.']]
    ]
  },
  {
    slug: 'subscription-terms', title: 'Subscription and Billing Terms', group: 'Commercial and account',
    intro: 'Draft framework for future paid subscriptions. The current newsletter subscription must not be confused with a paid service plan.',
    sections: [
      ['Current service status', ['The inspected application subscription record represents email/newsletter subscription status. It does not, by itself, establish paid billing, a payment processor or a paid customer entitlement.']],
      ['Paid plans', ['No prices, billing cycles, free trials, automatic renewals, taxes or payment processor are specified by this draft. These details must be approved and displayed before a paid plan is offered.']],
      ['Orders and payment', ['Before checkout is enabled, customers must receive clear information about the seller, plan features, total price, billing frequency, taxes, renewal, cancellation and applicable consumer rights.']],
      ['Changes and failed payments', ['Any plan changes, price changes, failed-payment handling, grace periods and access restrictions require a documented product decision and legal review.']]
    ]
  },
  {
    slug: 'refunds', title: 'Refund and Cancellation Policy', group: 'Commercial and account',
    intro: 'Draft policy framework. It does not create a refund entitlement, waive statutory rights or describe a payment process that has not been verified.',
    sections: [
      ['Newsletter cancellation', ['Email/newsletter preferences should be manageable separately from account deletion and any future paid subscription. The live unsubscribe and suppression workflow must be verified.']],
      ['Paid subscriptions', ['No paid refund window, pro-rata calculation, cancellation cutoff or payment dispute procedure is approved here. These must be set before paid checkout launches.']],
      ['Mandatory rights', ['Nothing in a final policy should exclude or restrict consumer rights or remedies that cannot lawfully be excluded.']],
      ['How to request help', ['A monitored billing contact and support procedure must be confirmed before this policy is published.']]
    ]
  },
  {
    slug: 'acceptable-use', title: 'Acceptable Use Policy', group: 'Commercial and account',
    intro: 'Draft rules for responsible use of TickFlow services and APIs.',
    sections: [
      ['Lawful use', ['Use the service only for lawful purposes and in compliance with applicable market, privacy, intellectual-property and export-control requirements.']],
      ['Account and access security', ['Do not share credentials where prohibited, evade access controls, impersonate others or access another user’s account or data.']],
      ['System integrity', ['Do not disrupt the service, introduce malicious code, overload endpoints, circumvent quotas or conduct security testing without prior written authorisation.']],
      ['Content and data restrictions', ['Do not scrape, copy, resell or redistribute provider content or model outputs unless the relevant rights and written permissions allow it.']],
      ['Enforcement', ['Investigation, suspension, appeal and reinstatement procedures must be defined in the final Terms and operational playbooks.']]
    ]
  },
  {
    slug: 'account-termination', title: 'Account Suspension and Termination', group: 'Commercial and account',
    intro: 'Draft explanation of account restrictions and closure. Final grounds, notice and appeal processes require approval.',
    sections: [
      ['User-requested closure', ['Users should be able to request account deletion through the documented account process, subject to identity checks, any applicable grace period and lawful retention exceptions.']],
      ['Security restrictions', ['Temporary restrictions may be necessary to protect accounts, users, providers or service integrity. The exact triggers and review process must be documented.']],
      ['Suspension and termination', ['The final policy must identify permitted grounds, notice requirements, urgent exceptions, appeal channels and treatment of active subscriptions or contractual commitments.']],
      ['Data after closure', ['Deletion of an account does not necessarily mean immediate erasure of every backup, audit or legally retained record. The final policy must match the approved retention schedule and applicable law.']]
    ]
  },
  {
    slug: 'intellectual-property', title: 'Intellectual Property Notice', group: 'Commercial and account',
    intro: 'Explains the distinction between the open-source TickFlow Intelligence repository and rights in the hosted service, data, models, contributions and brand assets.',
    sections: [
      ['Open-source software', ['The public TickFlow Intelligence repository includes an MIT licence. Users should read the actual repository licence and accompanying notices for the permissions and conditions that apply to the covered code.', 'The repository is published under the personal GitHub account AnyegaAlex, and its licence notice names an individual author. Repository publication and the MIT licence do not, by themselves, establish that all copyright has been assigned to TickFlow Capital Limited.']],
      ['Hosted service and third-party materials', ['The repository licence does not automatically cover hosted-service content, trademarks, provider data, news content, model weights, datasets or third-party software. Separate rights and licences apply.', 'The company must complete contributor and founder assignment evidence, review third-party licences and preserve applicable open-source notices before representing that it owns or may commercially exploit particular materials.']],
      ['Trademarks and branding', ['TickFlow names, logos and related brand assets must not be used in a way that implies endorsement or affiliation without permission. The final trademark ownership and registration status remain under review.']],
      ['Reporting concerns', ['A verified intellectual-property contact and a procedure for receiving notices must be published before this page is finalised.']]
    ]
  },
  {
    slug: 'contact', title: 'Contact and Legal Notices', group: 'Commercial and account',
    intro: 'Contact details and legal identity will be published here after they are verified and approved.',
    sections: [
      ['Legal entity', ['The intended operator and contracting entity for TickFlow Intelligence is TickFlow Capital Limited, a Kenyan private company, company number PVT-6Y1YWM6V, incorporated on 13 January 2026. The current registered office, authorised signatory and any product-specific contracting arrangements must be verified against current company records before publication.']],
      ['Legal and privacy contacts', ['The company uses legal@tickflowcapital.com for legal communications, but inbound monitoring and ownership of privacy, security and billing enquiries must be confirmed. Do not publish it as a monitored request channel until receipt, assignment and escalation have been tested. A separate verified contact route is required for data-subject requests and formal notices.']],
      ['Notices and complaints', ['The company must approve how formal notices, privacy requests, complaints, security reports and billing enquiries are received, acknowledged and escalated.']],
      ['Publication status', ['This page is a placeholder for verified contact information. Do not use it as a formal service-of-notice address until approved.']]
    ]
  }
];

const DraftNotice = () => (
  <aside role="note" className="mb-8 rounded-xl border border-amber-700/50 bg-amber-950/30 p-4 text-sm text-amber-100">
    <p className="font-semibold">Draft for review. Not yet effective.</p>
    <p className="mt-1 text-amber-100/80">
      This page is a working draft, not legal advice or an approved contract or policy. TickFlow Intelligence is a product of TickFlow Capital Limited, not a separate legal person.
      It must be reconciled with the deployed service, verified company records and applicable legal advice before publication.
      Do not rely on it as an effective legal notice.
    </p>
  </aside>
);

const LegalIndex = () => {
  const groups = [...new Set(pages.map((page) => page.group))];
  return (
    <div className="min-h-screen bg-black text-gray-300">
      <div className="mx-auto max-w-5xl px-4 py-12">
        <Link to="/" className="mb-6 inline-flex items-center text-sm text-gray-400 hover:text-white">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
        </Link>
        <header className="mb-8">
          <div className="mb-3 flex items-center gap-3">
            <div className="rounded-xl bg-gray-800 p-2"><ShieldCheck className="h-7 w-7 text-gray-300" /></div>
            <div>
              <p className="text-xs uppercase tracking-widest text-gray-500">TickFlow Intelligence</p>
              <h1 className="text-3xl font-bold text-white">Legal Centre</h1>
            </div>
          </div>
          <p className="max-w-3xl leading-7 text-gray-400">TickFlow Capital Limited is the intended operating entity for TickFlow Intelligence. This Legal Centre covers the hosted Intelligence application only. It does not replace the parent-company website notices or terms for TIES and other business lines. All pages remain drafts pending verification and approval.</p>
        </header>
        <DraftNotice />
        <div className="space-y-8">
          {groups.map((group) => (
            <section key={group}>
              <h2 className="mb-3 text-lg font-semibold text-white">{group}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {pages.filter((page) => page.group === group).map((page) => (
                  <Link key={page.slug} to={`/legal/${page.slug}`} className="group rounded-xl border border-gray-800 bg-gray-950/60 p-4 transition-colors hover:border-gray-600 hover:bg-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500">
                    <span className="flex items-center gap-2 font-medium text-gray-100"><FileText className="h-4 w-4 text-gray-500" />{page.title}</span>
                    <span className="mt-2 block text-sm leading-6 text-gray-400">{page.intro}</span>
                    <span className="mt-3 inline-block text-xs text-amber-300">Draft · Not effective</span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};

const LegalPage = () => {
  const { slug } = useParams();
  const page = pages.find((item) => item.slug === slug);

  if (!page) return <Navigate to="/legal" replace />;

  // Terms and Privacy must render the exact canonical documents whose hashes
  // are pinned by the server-side acceptance gate.
  const canonicalDocument = page.slug === 'terms'
    ? termsDocument
    : page.slug === 'privacy'
      ? privacyDocument
      : null;

  return (
    <div className="min-h-screen bg-black text-gray-300">
      <article className="mx-auto max-w-4xl px-4 py-12">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <Link to="/legal" className="hover:text-white">Legal Centre</Link>
          <span aria-hidden="true">/</span>
          <span className="text-gray-300">{page.title}</span>
        </nav>
        <header className="mb-7">
          <p className="mb-2 text-xs uppercase tracking-widest text-gray-500">TickFlow Intelligence · Public legal draft</p>
          <h1 className="text-3xl font-bold text-white sm:text-4xl">{page.title}</h1>
          <p className="mt-3 leading-7 text-gray-400">{page.intro}</p>
          <p className="mt-3 text-xs text-gray-500">Version {canonicalDocument?.version || '0.2'} · Review baseline 2 December 2026 · No effective date</p>
        </header>
        <DraftNotice />
        {canonicalDocument ? (
          <div className="space-y-4 leading-7 text-gray-300">
            <LegalDocumentBody document={canonicalDocument} />
          </div>
        ) : (
          <div className="space-y-8">
            {page.sections.map(([heading, paragraphs]) => (
              <section key={heading}>
                <h2 className="mb-3 text-xl font-semibold text-white">{heading}</h2>
                <div className="space-y-3 leading-7 text-gray-300">
                  {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              </section>
            ))}
          </div>
        )}
        <footer className="mt-12 border-t border-gray-800 pt-6">
          <p className="text-sm text-gray-500">This draft is not effective. Refer to the Legal Centre for related documents and current review status.</p>
          <Link to="/legal" className="mt-3 inline-flex min-h-[40px] items-center text-sm text-gray-300 hover:text-white">View all legal drafts</Link>
        </footer>
      </article>
    </div>
  );
};

export default function LegalCenter() {
  const { slug } = useParams();
  useEffect(() => {
    const page = pages.find((item) => item.slug === slug);
    document.title = page ? `${page.title} | TickFlow Intelligence` : 'Legal Centre | TickFlow Intelligence';
  }, [slug]);
  return slug ? <LegalPage /> : <LegalIndex />;
}
