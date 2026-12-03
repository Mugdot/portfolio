/* ==========================================================================
   EDIT THIS FILE to update your portfolio. No other file needs changing.

   - Videos  → media/videos/   (mp4, H.264)
   - Audio   → media/audio/    (mp3)
   - Images  → media/thumbs/   (jpg/png thumbnails, game screenshots)
   - Keep every file under 100 MB (GitHub's per-file limit).
   ========================================================================== */

window.PORTFOLIO = {
  site: {
    name: "MD Productions",
    person: "Atticus Hynd",
    tagline: "Film, music and video.",
    bio: "A dedicated film graduate (First Class, Film and Media Production) with a passion for film, television and games, with over 6 years of education in film, 2 years of hands-on camera experience and 5 years of video editing.",
    email: "atticushynd@me.com",
    phone: "",                           // left off the public site on purpose; add it if you want it shown
    github: "https://github.com/Mugdot",
    socials: [
      // { label: "YouTube",   url: "https://youtube.com/@you" },
      // { label: "Instagram", url: "https://instagram.com/you" },
    ],
    skills: ["Video Editing", "Videography", "Music Video Direction", "Game Development", "Music Production", "Sound Design",
             "Graphic Design", "Thumbnail Design", "Creative Initiative", "Customer Care", "Phone Communication"],
    // software you know: shown under "Tool knowledge" on the Experience page and the Full CV
    tools: ["Photoshop", "Premiere Pro", "DaVinci Resolve", "After Effects", "Filmora", "Audacity", "Wix", "Claude Artifacts"]
  },

  /* Messages from the "Do you like this CV? → YES" envelope are emailed here through FormSubmit.
     The very first message triggers a one-time activation email from FormSubmit: open it and click the link. */
  contact: {
    to: "atticushynd@me.com",
    subject: "New message from your portfolio"
  },

  /* Background music: plays these in order on every page (then starts over),
     fades in, and fades out whenever a video or track plays.
     The footer credit shows the song that's playing. */
  soundtrack: {
    artist: "Y0USE",                     // credit for every song unless a track sets its own artist
    volume: 0.35,                        // 0-1
    tracks: [
      { title: "mugdot's studio (demo)", file: "media/audio/mugdots-studio.mp3" },
      { title: "haunted arcade",          file: "media/audio/haunted-arcade.mp3" },
      { title: "cloud citadel (demo)",    file: "media/audio/cloud-citadel.mp3" },
      { title: "hollow cathedral (demo)", file: "media/audio/hollow-cathedral.mp3" },
      { title: "nightmare rift (demo)",   file: "media/audio/nightmare-rift.mp3" }
    ]
  },

  /* Plays on the TV when someone picks PLAY on the home screen. */
  showreel: {
    file: "",                            // e.g. "media/videos/showreel.mp4"
    poster: ""                           // optional still image
  },

  /* VIDEOS page. The first one with featured: true is shown large.
     Entries without a file show as "coming soon" tapes until you add one. */
  videos: [
    { title: "RSM - My name is Michelle and this is me", category: "Corporate Videography", year: 2024,
      file: "media/videos/rsm-michelle.mp4", thumb: "media/thumbs/rsm-michelle.jpg" },
    { title: "RSM - Capital allowances: Leisure and Hospitality", category: "Corporate Videography", year: 2024,
      file: "media/videos/rsm-capital-allowances.mp4", thumb: "media/thumbs/rsm-capital-allowances.jpg" },
    { title: "A Deal With The Devil - Trailer", category: "Film Videography",
      file: "media/videos/deal-with-the-devil-trailer.mp4", thumb: "media/thumbs/deal-with-the-devil-trailer.jpg" },
    { title: "A Deal With The Devil", category: "Film Videography",
      file: "media/videos/a-deal-with-the-devil.mp4", thumb: "media/thumbs/a-deal-with-the-devil.jpg" },
    // {
    //   title: "Project Title",
    //   file: "media/videos/project.mp4",
    //   thumb: "media/thumbs/project.jpg",  // optional
    //   category: "Film Videography",       // makes the filter tabs
    //   year: 2026,
    //   description: "What you did on it.",
    //   featured: true
    // },
  ],

  /* MUSIC page.
     file:  an mp3 for the cassette player
     video: a music video, opened with ▶ WATCH
     Entries with neither are listed as "coming soon". */
  audio: [
    { title: "CRY", subtitle: "Y0USE", video: "media/videos/y0use-cry.mp4", thumb: "media/thumbs/y0use-cry.jpg" },
    { title: "SHOULD'VE SAID", subtitle: "Y0USE", video: "media/videos/y0use-should-said-v.mp4", thumb: "media/thumbs/y0use-should-said-v.jpg" },
    { title: "WOMBO COMBO", subtitle: "Y0USE", video: "media/videos/y0use-wombo-combo.mp4", thumb: "media/thumbs/y0use-wombo-combo.jpg" },
    { title: "DO IT RIGHT", subtitle: "Y0USE", video: "media/videos/y0use-do-it-right.mp4", thumb: "media/thumbs/y0use-do-it-right.jpg" },
    { title: "UNDERSTAND ME", subtitle: "Y0USE", video: "media/videos/y0use.mp4", thumb: "media/thumbs/y0use.jpg" },
    { title: "MORPHINE", subtitle: "CYAN341", video: "media/videos/cyan341.mp4", thumb: "media/thumbs/cyan341.jpg" },
    { title: "NHA PROMOTIONAL", category: "Rilas Edge", video: "media/videos/notting-hill.mp4", thumb: "media/thumbs/notting-hill.jpg" },
    { title: "NEON HEARTBEAT", subtitle: "MTS", video: "media/videos/md-neon-heartbeat.mp4", thumb: "media/thumbs/md-neon-heartbeat.jpg" },
    // { title: "Track Name", file: "media/audio/track.mp3", category: "Score", year: 2026, description: "" },
  ],

  /* EXPERIENCE page ---------------------------------------------------- */
  experience: [
    { role: "Music Video & Game Development", org: "MDSTUDIOS", period: "2025 - Present", points: [
      "Directing, filming and editing music videos",
      "Developing games, including the BONEBOX demo",
      "Composing original music and sound design"
    ] },
    { role: "Pre-Caller", org: "Community Fibre", period: "October 2025 - Present", points: [
      "Customer care",
      "Managing customers and calls to ensure operations can run smoothly the following day",
      "Clear, professional phone communication"
    ] },
    { role: "Video Editor | Videographer", org: "RSM", period: "2024", points: [
      "Helped film videos for an accounting firm",
      "Edited multiple videos that were used externally on YouTube",
      "Responsible for designing graphics"
    ] },
    { role: "Videographer + Editor", org: "Rilas Edge", period: "2023", points: [
      "Filmed and edited a promotional music video for the band Rilas Edge"
    ], link: { label: "Watch on YouTube", url: "https://www.youtube.com/watch?v=FRvjjq4DDC0" } },
    { role: "Social Media Manager", org: "Seasons Art Class", period: "2023", points: [
      "Managing social media posts", "Photography", "Videography"
    ] }
  ],

  education: [
    { level: "Higher Education (University)", period: "2022 - 2025", school: "University of Brighton",
      details: ["Film and Media Production: First Class degree", "Module skills: Television production, Podcasting"] },
    { level: "Further Education", period: "2020 - 2022", school: "Reigate College",
      details: ["Media Production: Merit", "Geography: 5", "3D Design: 4"] },
    { level: "Secondary Education", period: "2014 - 2020", school: "Royal Russell School",
      details: ["Maths: 6", "English: 7/6", "Film: 6", "Geography: 6", "Design Technology: 6"] }
  ],

  awards: [
    "Principal's Award for Film - 2022",
    "ICT and Computing Award - 2016",
    "Scrabble champion two years running - 2017/18"
  ],

  /* MY STORY tab: one string per paragraph. Rewrite freely. */
  story: [
    "I'm a highly dedicated film graduate with a great passion for film, television and games. In 2025 I finished my Film and Media Production course at the University of Brighton with a First class degree.",
    "I have over 6 years of education in film, 2 years of hands-on practical experience with cameras, and I've been practising video editing for 5 years.",
    "I'm a big fan of horror and comedy films as well as game based tv/film. I am using that passion to develop my own online games, scripts and music.",
    "I want to keep developing my editing skills and build a better knowledge of the film and television industry."
  ],
  // a photo shown in My Story, after the first paragraph
  storyPhoto: { image: "media/photos/behind-the-camera.jpg", caption: "behind the camera" },

  /* PHOTOSHOP page: put images in media/thumbs/ (jpg/png). Click one to see it large. */
  photoshop: [
    { title: "A Deal With The Devil", image: "media/photoshop/a-deal-with-the-devil-poster.jpg", description: "Film poster" },
    { title: "Untitled", image: "media/photoshop/portrait.jpg" },
    { title: "Untitled", image: "media/photoshop/stars.jpg" },
    { title: "FISHFISH", image: "media/photoshop/fishfish.jpg" },
    { title: "Untitled", image: "media/photoshop/phone-collage.jpg" },
    { title: "HEAVEN HELL", image: "media/photoshop/heaven-hell.jpg" },
    { title: "Paprika", image: "media/photoshop/paprika.jpg" },
    { title: "Stay With Me", image: "media/photoshop/stay-with-me.jpg" },
  ],

  /* VISUAL SCRIPT page: each entry is a sheet of lined paper; click to open it.
     status: the tag at the top of the sheet   pdf + pages: the script, shown page by page
     logline: shown when a sheet without a script is opened */
  visualScript: [
    { title: "A Deal With The Devil", status: "Short film", logline: "The hotel is not what it seems.", pdf: "media/scripts/a-deal-with-the-devil.pdf", pages: 10 },  // pages: images in media/scripts/a-deal-with-the-devil/
    { title: "Duplicity", status: "In production", logline: "What would happen if you could make everyone see you as perfect, apart from yourself..." },
    { title: "3y344n3y3", status: "In production", logline: "What happens when biotech becomes spyware?" },
  ],

  /* UPCOMING page: each project is a 3D cartridge.
     image: the cartridge label (put it in media/thumbs/, any size; it's cropped to fill the label)
     status: the badge under the cartridge, e.g. "In development", "Filming", "2026" */
  upcoming: [
    // fit: "contain" shows the whole image (bg fills the rest of the label); pixel: true keeps pixel art crisp
    { title: "Project Wisteria", status: "In development", description: "", image: "media/upcoming/project-01.webp", fit: "contain", bg: "#1a1418", pixel: true },
    { title: "Project Eclipse", status: "In development", description: "", image: "media/upcoming/project-02.webp", fit: "contain", bg: "#17131f" },
    { title: "Project.exe", status: "In development", description: "", image: "media/upcoming/project-03.png",  fit: "contain", bg: "#0d0e12", pixel: true },
    { title: "Project Jester", status: "In development", description: "", image: "media/upcoming/project-04.webp", fit: "contain", bg: "#211f22" },
    { title: "Project Angyboo", status: "In development", description: "", image: "media/upcoming/project-05.jpg" },
    { title: "Project 3y344n3y3", status: "In development", description: "", image: "media/upcoming/project-06.png",  fit: "contain", bg: "#000000", pixel: true },
    { title: "Project Toxicity", status: "In development", description: "", image: "media/upcoming/project-07.png",  fit: "contain", bg: "#120d10", pixel: true },
  ],

  /* GAMES page: picked on the handheld's screen. */
  games: [
    { title: "BONEBOX", description: "Playable demo", embed: "https://mugdot.github.io/bonebox-demo/" },  // embed: plays inside the console
    { title: "ASCENT", description: "" },
    { title: "...", description: "" },
    // { title: "Game Title", role: "Design & Sound", year: 2026, platform: "PC", description: "Short line.", link: "https://itch.io/..." },
  ]
};
