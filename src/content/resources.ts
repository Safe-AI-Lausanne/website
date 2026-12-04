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

export const resourceGroups: ResourceGroup[] = [
  {
    title: "Start here",
    intro: "New to AI safety? Read these in order.",
    numbered: true,
    items: [
      {
        title: "AISafety.info",
        source: "aisafety.info",
        url: "https://aisafety.info",
        note: "Short, plain-language answers to the most common questions about AI risk.",
      },
      {
        title: "Why AI risks are the world's most pressing problems",
        source: "80,000 Hours",
        url: "https://80000hours.org/problem-profiles/artificial-intelligence/",
        note: "The case for working on AI safety, and what kinds of work exist.",
      },
      {
        title: "Concrete Problems in AI Safety",
        source: "Amodei et al., 2016",
        url: "https://arxiv.org/abs/1606.06565",
        note: "The paper that framed safety as a set of tractable machine-learning research problems.",
      },
      {
        title: "Risks from Learned Optimization",
        source: "Hubinger et al., 2019",
        url: "https://arxiv.org/abs/1906.01820",
        note: "Introduces mesa-optimization and inner alignment.",
      },
      {
        title: "Training language models to follow instructions with human feedback",
        source: "Ouyang et al., 2022",
        url: "https://arxiv.org/abs/2203.02155",
        note: "The InstructGPT paper: how RLHF became the standard way to align chat models.",
      },
    ],
  },
  {
    title: "Courses and programmes",
    items: [
      {
        title: "BlueDot Impact courses",
        source: "BlueDot Impact",
        url: "https://bluedot.org/courses",
        note: "Free online cohorts on AI safety and governance, the usual first structured course.",
      },
      {
        title: "AI Safety, Ethics, and Society",
        source: "Dan Hendrycks",
        url: "https://www.aisafetybook.com/",
        note: "A free textbook covering technical safety, governance and ethics.",
      },
      {
        title: "ARENA",
        source: "ARENA",
        url: "https://www.arena.education/",
        note: "Hands-on ML engineering bootcamp for alignment research, with open materials.",
      },
      {
        title: "MATS",
        source: "MATS Research",
        url: "https://www.matsprogram.org/",
        note: "Mentored research programme with leading alignment researchers. Several SAIL members have taken part.",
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
        title: "Apart Research sprints",
        source: "Apart Research",
        url: "https://apartresearch.com/",
        note: "Weekend research hackathons, run worldwide with local hubs. A good first research project.",
      },
      {
        title: "AISafety.com",
        source: "aisafety.com",
        url: "https://www.aisafety.com/",
        note: "Directories of courses, events, jobs and funding across the field.",
      },
    ],
  },
  {
    // Links only: other groups, events and places in Switzerland. Being listed here says nothing about working together.
    title: "Elsewhere in Switzerland",
    intro: "Other AI safety groups, events and places in Switzerland.",
    items: [
      {
        title: "Zurich AI Safety",
        source: "zurich.aisafety.ch",
        url: "https://zurich.aisafety.ch/",
        note: "An AI safety community in Zurich, with meetups, courses and research projects.",
      },
      {
        title: "Swiss AI Safety Days",
        source: "swissaisafetydays.ch",
        url: "https://swissaisafetydays.ch/",
        note: "An AI safety conference at ETH Zurich, organised by Zurich AI Safety.",
      },
      {
        title: "PEAKS",
        source: "peaks-office.ch",
        url: "https://peaks-office.ch/",
        note: "A coworking space in Zurich for people working on AI safety, biosecurity and effective altruism, which also hosts events.",
      },
    ],
  },
];
