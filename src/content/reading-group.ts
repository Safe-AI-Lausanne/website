// Reading group page content.

export const readingGroup = {
  when: "Every two weeks during the semester, on a day announced in advance",
  where: "EPFL campus. The room is on each Luma event.",
  format: "A short presentation of the paper, then open discussion.",
  who: "Anyone interested in AI safety, newcomers and experts alike. No background needed.",
};

// Papers discussed in past sessions, newest first. Add a line after each session.
export type Paper = { date: string; title: string; venue?: string; url: string };

export const papersRead: Paper[] = [
  {
    date: "2025-12-10",
    title: "Strong Model Collapse",
    venue: "ICML 2025",
    url: "https://arxiv.org/abs/2410.04840",
  },
  {
    date: "2025-11-26",
    title: "Utility Engineering: Analyzing and Controlling Emergent Value Systems in AIs",
    venue: "2025",
    url: "https://arxiv.org/abs/2502.08640",
  },
  {
    date: "2025-11-12",
    title: "Stress Testing Deliberative Alignment for Anti-Scheming Training",
    venue: "2025",
    url: "https://arxiv.org/abs/2509.15541",
  },
  {
    date: "2025-10-29",
    title: "Detecting Pretraining Data from Large Language Models",
    venue: "ICLR 2024",
    url: "https://arxiv.org/abs/2310.16789",
  },
  {
    date: "2025-10-08",
    title: "Chain-of-Thought Is Not Explainability",
    venue: "2025",
    url: "https://www.oxfordmartin.ox.ac.uk/publications/chain-of-thought-is-not-explainability",
  },
];
