// Details for the Legal notice and Privacy page (/legal).
// Source: EA Lausanne's page on effectivealtruism.ch/lausanne (legal form, statutes, committee).
// Anything left as null is shown on the page highlighted as "To confirm", so nothing is invented.

export const legal = {
  /** The organisation responsible for the website. SAIL is a commission of it. */
  organisation: "Effective Altruism Lausanne",
  organisationUrl: "https://www.effectivealtruism.ch/lausanne",
  organisationEmail: "lausanne@effectivealtruism.ch",
  legalForm: "Non-profit association within the meaning of Art. 60 ff. of the Swiss Civil Code" as string | null,
  /** EA Lausanne publishes its past and current statutes here */
  statutesUrl: "https://drive.google.com/drive/u/0/folders/12LsTEZaGVi6wBUrxyefGeb1ZiQ1p8YSk",
  address: "EPFL, 1015 Lausanne, Switzerland" as string | null,
  /** The association's committee, as listed on its page */
  committee: [
    { name: "Markus", role: "President" },
    { name: "Tara", role: "Vice-President" },
    { name: "Leander", role: "Treasurer" },
  ],
  /** How long answers to the volunteer and project forms are kept, e.g. "until the end of the following semester" */
  formRetention: "for one semester" as string | null,
  /** Date of the last change to the page (YYYY-MM-DD) */
  lastUpdated: "2026-12-06",
};
