import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import type { ReactNode } from "react";
import { InfoRows, PageHeader, Section } from "@/components/blocks";
import { funders, site } from "@/content/site";
import { legal } from "@/content/legal";

const path = "/legal";

export const metadata: Metadata = pageMetadata({
  title: "Legal notice",
  description:
    "Who runs the Safe AI Lausanne website, how we handle personal data, and how long we keep it.",
  path,
});

const ext = { target: "_blank", rel: "noopener noreferrer", className: "link" } as const;

/** A value that still has to be filled in, in src/content/legal.ts. */
function ToConfirm({ children }: { children: ReactNode }) {
  return (
    <span className="border border-dashed border-sail-ink bg-sail/10 px-1.5 py-0.5 text-[15px] text-sail-ink">
      To confirm: {children}
    </span>
  );
}

/** Long-form text: headings, paragraphs and lists with comfortable spacing. */
function Prose({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-3xl [&_h3]:mt-12 [&_h3]:mb-3 [&_h3:first-child]:mt-0 [&_li+li]:mt-2 [&_p+p]:mt-4 [&_p+ul]:mt-4 [&_ul+p]:mt-4">
      {children}
    </div>
  );
}

const swissDate = (iso: string) => iso.split("-").reverse().join(".");

export default function LegalPage() {
  return (
    <>
      <PageHeader
        crumb="Legal"
        path={path}
        title="Legal notice and privacy."
        lead={`Who runs this website, how we handle your data, and the small print. Last updated ${swissDate(legal.lastUpdated)}.`}
      />

      <Section id="notice" index={1} label="Legal notice">
        <div className="max-w-3xl" data-reveal>
          <p>
            This website ({site.url.replace("https://", "")}) is published by {site.name} (SAIL), a student group and a
            commission of {legal.organisation}. {legal.organisation} is responsible for the website.
          </p>
        </div>
        <div className="mt-10 max-w-4xl">
          <InfoRows
            rows={[
              {
                label: "Organisation",
                value: (
                  <a href={legal.organisationUrl} {...ext}>
                    {legal.organisation}
                  </a>
                ),
              },
              {
                label: "Legal form",
                value: legal.legalForm ? (
                  <>
                    {legal.legalForm}.{" "}
                    <a href={legal.statutesUrl} {...ext}>
                      Statutes
                    </a>
                  </>
                ) : (
                  <ToConfirm>legal form of EA Lausanne</ToConfirm>
                ),
              },
              { label: "Address", value: legal.address ?? <ToConfirm>postal address</ToConfirm> },
              {
                label: "Represented by",
                value: `Its committee: ${legal.committee.map((m) => `${m.name} (${m.role})`).join(", ")}.`,
              },
              {
                label: "Email",
                value: (
                  <>
                    SAIL:{" "}
                    <a href={`mailto:${site.email}`} className="link">
                      {site.email}
                    </a>
                    <br />
                    {legal.organisation}:{" "}
                    <a href={`mailto:${legal.organisationEmail}`} className="link">
                      {legal.organisationEmail}
                    </a>
                  </>
                ),
              },
              {
                label: "Funding",
                value: `SAIL is funded by ${funders
                  .map((f) => (f.note ? `${f.name} (${f.note})` : f.name))
                  .join(" and ")}.`,
              },
            ]}
          />
        </div>
        <p className="mt-8 max-w-3xl text-ink-2" data-reveal>
          SAIL is a student group that meets at EPFL. This website is run by SAIL, not by EPFL, and EPFL is not
          responsible for its content.
        </p>
      </Section>

      <Section id="privacy" index={2} label="Privacy policy">
        <Prose>
          <h3>Who is responsible</h3>
          <p>
            {legal.organisation} is responsible for the personal data processed through this website and through
            SAIL&rsquo;s activities. For any question about your data, write to{" "}
            <a href={`mailto:${site.email}`} className="link">
              {site.email}
            </a>
            .
          </p>
          <p>
            We follow the Swiss{" "}
            <a href="https://www.fedlex.admin.ch/eli/cc/2022/491/en" {...ext}>
              Federal Act on Data Protection
            </a>{" "}
            (FADP). If you are in the European Union, the General Data Protection Regulation (GDPR) may also apply.
          </p>

          <h3>Visiting this website</h3>
          <p>
            This website is hosted on Vercel, a service of Vercel Inc. (USA), at sailausanne.ch. Our old address,
            lausanne.aisafety.ch, is on GitHub Pages, a service of GitHub, Inc. (USA), and only forwards visitors to
            sailausanne.ch. To deliver the pages and keep them secure, they
            process technical data such as your IP address, the time of your visit and your browser type, and may keep
            it in server logs. See the{" "}
            <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" {...ext}>
              GitHub Privacy Statement
            </a>{" "}
            and the{" "}
            <a href="https://vercel.com/legal/privacy-policy" {...ext}>
              Vercel Privacy Policy
            </a>
            . This data may be processed in the United States.
          </p>
          <p>
            To show our latest events, the pages load the list of events from sailausanne.ch (on Vercel), which gets
            it from Luma. Your browser does not contact Luma for this.
          </p>
          <p>
            The website itself sets no cookies and uses no analytics, tracking or advertising. Fonts are served from
            this website, not from a third party. If you close the pop-up that announces our next event, your browser
            remembers that in its local storage, on your device only, so the pop-up stays closed for that event.
          </p>

          <h3>The event calendar on Luma</h3>
          <p>
            Our events are published on Luma (luma.com), a service based in the United States. The Events page embeds
            our Luma calendar: when you open that page, your browser connects to Luma, which receives your IP address
            and browser data and may set cookies. When you register for an event, Luma and SAIL (as organiser) receive
            the details you give, such as your name and email address. We use them only to run that event and to send
            you information about it. See the{" "}
            <a href="https://luma.com/privacy-policy" {...ext}>
              Luma Privacy Policy
            </a>
            .
          </p>

          <h3>Forms</h3>
          <p>
            The volunteer form, the speaker form for the AI Safety Series and the form to join our Telegram group are
            SAIL Forms: your answers are stored in SAIL Mail, SAIL’s own system hosted on Cloudflare (its servers may be
            outside Switzerland). The speaker form can email you a copy of your answers. The project application form is
            a Google Form: answers to it are stored by Google (see the{" "}
            <a href="https://policies.google.com/privacy" {...ext}>
              Google Privacy Policy
            </a>
            ). Only the SAIL team sees your answers. We use them only to select and coordinate volunteers and speakers,
            to add you to our Telegram group or to match you with a project, and keep them{" "}
            {legal.formRetention ?? <ToConfirm>how long answers are kept</ToConfirm>}.
          </p>

          <h3>Email and Telegram</h3>
          <p>
            If you{" "}
            <a href={`mailto:${site.email}`} className="link">
              email us
            </a>
            , we use your address and message only to reply. If you join our Telegram group, other
            members can see your Telegram name and messages, and the{" "}
            <a href="https://telegram.org/privacy" {...ext}>
              Telegram Privacy Policy
            </a>{" "}
            applies.
          </p>

          <h3>Links to other websites</h3>
          <p>
            We link to other websites, such as Luma, Telegram, LinkedIn and the websites of our partners. Their own
            privacy policies apply once you are there.
          </p>

          <h3>Your rights</h3>
          <p>You can ask us at any time to:</p>
          <ul className="bullets">
            <li>tell you what personal data we hold about you;</li>
            <li>correct or delete it;</li>
            <li>stop using it, for example to stop sending you event emails.</li>
          </ul>
          <p>
            Write to{" "}
            <a href={`mailto:${site.email}`} className="link">
              {site.email}
            </a>
            . If you think we have not handled your data correctly, you can contact the{" "}
            <a href="https://www.edoeb.admin.ch/en" {...ext}>
              Federal Data Protection and Information Commissioner
            </a>{" "}
            (FDPIC) or, in the EU, your national data protection authority.
          </p>

          <h3>Changes</h3>
          <p>
            We update this page when our activities or the services we use change. The date at the top shows the last
            update.
          </p>
        </Prose>
      </Section>

      <Section id="small-print" index={3} label="Small print">
        <Prose>
          <h3 id="logos">Logos and trademarks</h3>
          <p>
            The SAIL name and logo belong to {site.name}. The names and logos of our funders and partners belong to
            their owners: we show them only to say who funds us and who we work with. EPFL is named to say where we are
            based. If you represent one of these organisations and would like us to change or remove your logo,{" "}
            <a href={`mailto:${site.email}`} className="link">
              email us
            </a>
            .
          </p>

          <h3 id="copyright">Copyright</h3>
          <p>
            Texts and design © {new Date().getFullYear()} {site.name}. Paper titles and summaries describe work by the
            authors named; the papers belong to their authors and publishers. Event details come from the SAIL calendar
            on Luma.
          </p>

          <h3 id="disclaimer">Disclaimer</h3>
          <p>
            We take care to keep this website accurate, but we cannot guarantee that everything on it is complete or up
            to date. Event dates and rooms can change: the event page on Luma is always the reference. We are not
            responsible for the content of external websites we link to.
          </p>
        </Prose>
      </Section>
    </>
  );
}
