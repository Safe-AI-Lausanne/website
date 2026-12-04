// Selected publications by SAIL members (papers only), shown on the Research page. Newest first.

export type Project = {
  title: string;
  authors: string[]; // every author, in paper order. SAIL members (see sailMembers below) are shown in bold.
  summary: string;
  term: string; // year, e.g. "2026" (papers are grouped by it on the Research page)
  highlight?: string; // short badge, e.g. "NeurIPS 2025 spotlight"
  paperUrl?: string;
  codeUrl?: string;
};

export const projects: Project[] = [
  {
    title: "Looking Like a Test: What Format Does to Evaluation Awareness in Language Models",
    authors: ["Chengheng Li Chen", "Raghav Singhal", "Julian Minder", "Kyuhee Kim", "Robert West"],
    summary:
      "Shows that format cues, such as a question with answer options, make conversations look like tests to language models, and that models told to underperform when evaluated do so more on test-like formats. So a sandbagging score depends partly on the format it is measured in.",
    term: "2026",
    highlight: "ICLR 2027 submission",
    paperUrl: "https://openreview.net/forum?id=Z9PwmPQpT7",
  },
  {
    title: "ChainMark: Model-Free LLM Watermarking with Closed-Form Calibration",
    authors: ["Chengheng Li Chen", "Kyuhee Kim"],
    summary:
      "A watermark for LLM-generated text that can be detected without access to the model, with a closed-form way to set it for a target false-positive rate. Presented at the ICML 2026 Workshop on Trustworthy AI for Good (AI4GOOD), non-archival.",
    term: "2026",
    highlight: "ICML 2026 workshop",
    paperUrl: "https://arxiv.org/abs/2607.18445",
  },
  {
    title: "Do LLMs Game Formalization? Evaluating Faithfulness in Logical Reasoning",
    authors: ["Kyuhee Kim", "Auguste Poiroux", "Antoine Bosselut"],
    summary:
      "Tests whether LLMs that write Lean 4 proofs quietly change the problem when translating it into formal logic, and shows that high compilation rates are not evidence of faithful reasoning. Presented at the ICLR 2026 Workshop on AI Verification in the Wild (VerifAI-2), non-archival.",
    term: "2026",
    highlight: "ICLR 2026 workshop",
    paperUrl: "https://arxiv.org/abs/2604.19459",
    codeUrl: "https://github.com/koreankiwi99/formalization-gaming",
  },
  {
    title: "OS-Harm: A Benchmark for Measuring Safety of Computer Use Agents",
    authors: [
      "Thomas Kuntz",
      "Agatha Duzan",
      "Hao Zhao",
      "Francesco Croce",
      "Zico Kolter",
      "Nicolas Flammarion",
      "Maksym Andriushchenko",
    ],
    summary: "A benchmark of harmful capabilities for AI agents. Accepted as a spotlight paper at NeurIPS 2025.",
    term: "2025",
    highlight: "NeurIPS 2025 spotlight",
    paperUrl: "https://arxiv.org/abs/2506.14866",
  },
  {
    title: "Low-Perplexity LLM-Generated Sequences and Where To Find Them",
    authors: ["Arthur Wuhrmann", "Anastasiia Kucherenko", "Andrei Kucharavy"],
    summary:
      "Uses perplexity to detect verbatim memorization in LLM output by finding low-perplexity regions in generated text. Comes with an open-source detection tool.",
    term: "2025",
    paperUrl: "https://arxiv.org/abs/2507.01844",
    codeUrl: "https://github.com/Reliable-Information-Lab-HEVS/ACL-2025-Low-perplexity-LLM-generated-sequences",
  },
];

// SAIL members. Their names are shown in bold in author lists.
export const sailMembers: string[] = [
  "Chengheng Li Chen",
  "Kyuhee Kim",
  "Thomas Kuntz",
  "Agatha Duzan",
  "Arthur Wuhrmann",
  "Joshua Cohen-Dumani",
  "Léo Gabriel Paoletti",
];

// The application form for semester projects at EPFL labs.
export const projectApplicationUrl = "https://forms.gle/fvNgDCeLV69k29FA7";
