// Resources page. Each group is shown with its heading on the left and a ruled list on the right.

export type Resource = {
  title: string;
  source: string; // author, organisation or site
  url: string;
  note: string; // one line on why it's worth your time
};

export type ResourceGroup = {
  title: string;
  intro?: string;
  numbered?: boolean;
  items: Resource[];
};

// Checked in December 2026 against what BlueDot Impact's courses, 80,000 Hours and AISafety.com recommend.
export const resourceGroups: ResourceGroup[] = [
  {
    title: "Start here",
    intro:
      "New to AI safety? Read these in order: the first three for anyone, the last three if you have a technical background.",
    numbered: true,
    items: [
      {
        title: "Intro to AI safety",
        source: "AISafety.info",
        url: "https://aisafety.info/questions/NM3Q/Intro-to-AI-safety",
        note: "Short, plain-language answers to the most common questions about AI risk, kept up to date.",
      },
      {
        title: "How AI could create the world's biggest problems",
        source: "80,000 Hours, 2026",
        url: "https://80000hours.org/problem-profiles/artificial-intelligence/",
        note: "Why advanced AI may be the most pressing problem of our time, and the risks it brings.",
      },
      {
        title: "International AI Safety Report 2026",
        source: "Yoshua Bengio et al., 2026",
        url: "https://internationalaisafetyreport.org/publication/international-ai-safety-report-2026",
        note: "Over 100 experts on what general-purpose AI can do today and the risks it poses. Start with the summary.",
      },
      {
        title: "Why AI alignment could be hard with modern deep learning",
        source: "Ajeya Cotra, 2021",
        url: "https://www.cold-takes.com/why-ai-alignment-could-be-hard-with-modern-deep-learning/",
        note: "How today's training methods could produce AI that pursues the wrong goals, explained without maths.",
      },
      {
        title: "An Approach to Technical AGI Safety and Security",
        source: "Google DeepMind, 2025",
        url: "https://arxiv.org/abs/2504.01849",
        note: "A map of the main risks (misuse, misalignment, mistakes) and of the defences being built against them.",
      },
      {
        title: "Recommendations for Technical AI Safety Research Directions",
        source: "Anthropic, 2025",
        url: "https://alignment.anthropic.com/2025/recommended-directions/",
        note: "A tour of the open research problems: evaluations, AI control, scalable oversight, robustness and more.",
      },
    ],
  },
  {
    title: "Courses and programmes",
    intro: "From a first course to a research programme.",
    items: [
      {
        title: "BlueDot Impact courses",
        source: "BlueDot Impact",
        url: "https://bluedot.org/courses",
        note: "Free online courses in small groups. Most people start with AGI Strategy, then Technical AI Safety or Frontier AI Governance.",
      },
      {
        title: "AI Safety Atlas",
        source: "CeSIA",
        url: "https://ai-safety-atlas.com/",
        note: "A free online textbook on capabilities, risks, strategy, governance and evaluations, with guides for reading it in a group.",
      },
      {
        title: "ARENA",
        source: "ARENA",
        url: "https://www.arena.education/",
        note: "A funded ML engineering bootcamp in London for technical safety work. Its exercises are free to work through on your own.",
      },
      {
        title: "SPAR",
        source: "Kairos",
        url: "https://sparai.org/",
        note: "A free, remote, part-time research programme: three months on a project with an AI safety mentor.",
      },
      {
        title: "MATS",
        source: "MATS Research",
        url: "https://www.matsprogram.org/",
        note: "A funded research fellowship with leading AI safety mentors, in Berkeley and London. Several SAIL members have taken part.",
      },
    ],
  },
  {
    title: "Research and community",
    items: [
      {
        title: "AI Alignment Forum",
        source: "alignmentforum.org",
        url: "https://www.alignmentforum.org/",
        note: "Where much of the alignment research community posts and discusses work.",
      },
      {
        title: "LessWrong",
        source: "lesswrong.com",
        url: "https://www.lesswrong.com/",
        note: "Broader discussion of AI, rationality and forecasting.",
      },
      {
        title: "AI Safety Newsletter",
        source: "Center for AI Safety",
        url: "https://newsletter.safe.ai/",
        note: "The news in AI safety every two weeks, written for readers without a technical background.",
      },
      {
        title: "Apart Research sprints",
        source: "Apart Research",
        url: "https://apartresearch.com/sprints",
        note: "Free weekend research hackathons, online and at local sites, about once a month. A good first research project.",
      },
      {
        title: "AISafety.com",
        source: "aisafety.com",
        url: "https://aisafety.com/",
        note: "Directories of courses, events, communities, jobs and funding across the field.",
      },
    ],
  },
  {
    // Links only: other groups, events and places in Switzerland. Being listed here says nothing about working together.
    title: "Elsewhere in Switzerland",
    intro: "Other AI safety groups, events and organisations in Switzerland.",
    items: [
      {
        title: "Zurich AI Safety",
        source: "zurich.aisafety.ch",
        url: "https://zurich.aisafety.ch/",
        note: "An AI safety community in Zurich, with talks, reading groups and meetups at ETH.",
      },
      {
        title: "Swiss AI Safety Days",
        source: "swissaisafetydays.ch",
        url: "https://swissaisafetydays.ch/",
        note: "An AI safety conference at ETH Zurich, organised by Zurich AI Safety.",
      },
      {
        title: "PEAKS Zurich",
        source: "peaks-office.ch",
        url: "https://peaks-office.ch/",
        note: "A coworking space in Zurich for people working on AI safety, biosecurity and effective altruism, which also hosts events.",
      },
      {
        title: "Simon Institute for Longterm Governance",
        source: "simoninstitute.ch",
        url: "https://simoninstitute.ch/",
        note: "A think tank in Geneva working on international cooperation to govern frontier AI.",
      },
      {
        title: "Geneva AI Summit",
        source: "Swiss Confederation",
        url: "https://genevaaisummit.swiss/",
        note: "An international summit on AI hosted by Switzerland in Geneva in June 2027. AI safety is one of its themes.",
      },
    ],
  },
];
