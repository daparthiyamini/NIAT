/* NIAT campus walk: every stop on the walk, in the order of the content doc's
   "New Homepage Flow". All facts come from the content doc and niatindia.com. */
(function () {
  const P = id => (window.NIAT_PHOTOS && NIAT_PHOTOS[id] ? NIAT_PHOTOS[id].src : '');

  // A photo card that leads with year + outcome, as the doc asks
  const card = o => `
    <figure class="card${o.photo ? '' : ' card--type'}" ${o.tint ? `style="--tint:${o.tint}"` : ''}>
      ${o.photo ? `<img src="${P(o.photo)}" alt="${o.alt || o.title}" loading="lazy">` : `<span class="card-glyph">${o.glyph}</span>`}
      <figcaption>
        ${o.lead ? `<span class="card-lead">${o.lead}</span>` : ''}
        <b class="card-big">${o.big}</b>
        <span class="card-title">${o.title}</span>
        ${o.cap ? `<span class="card-cap">${o.cap}</span>` : ''}
      </figcaption>
    </figure>`;
  const stat = (big, txt) => `<div class="stat"><b>${big}</b><span>${txt}</span></div>`;
  const note = t => `<p class="note">${t}</p>`;

  const UNIS = [["GMR Institute of Technology","Vizianagaram","Andhra Pradesh"],["Ajeenkya DY Patil University","Pune","Maharashtra"],["Sanjay Ghodawat University","Kolhapur","Maharashtra"],["Noida International University","Noida","Delhi NCR"],["SMR University","Hyderabad","Telangana"],["Sushant University","Gurgaon","Haryana"],["Visakha Institute of Engineering & Technology","Visakhapatnam","Andhra Pradesh"],["PK DAS Institute of Social Sciences, Health Sciences & Technology","Coimbatore","Tamil Nadu"],["Lingaya’s Institute of Management and Technology","Vijayawada","Andhra Pradesh"],["Bharath Institute of Higher Education and Research","Chennai","Tamil Nadu"],["St. Peter’s Institute of Higher Education and Research (SPIHER)","Chennai","Tamil Nadu"],["Lingaya’s Vidyapeeth","Faridabad","Haryana"],["Sri Sri University","Cuttack","Odisha"],["T.S Mishra University","Lucknow","Uttar Pradesh"],["Subharti University","Meerut","Uttar Pradesh"],["Chaitanya Deemed to be University","Hyderabad","Telangana"],["Geeta University","Panipat","Haryana"],["S-VYASA University School of Advanced Studies","Bengaluru","Karnataka"],["Yenepoya Bangalore","Bangalore","Karnataka"],["AMET University","Chennai","Tamil Nadu"],["Yenepoya University","Mangalore","Karnataka"],["Vivekananda Global University","Jaipur","Rajasthan"],["St. Peter’s Institute of Higher Education and Research (SPIHER)","Bangalore","Karnataka"],["B. S. Abdur Rahman Crescent Institute of Science & Technology","Chennai","Tamil Nadu"],["Annamacharya University","Kadapa","Andhra Pradesh"],["Sandip University","","Maharashtra"],["Nadimpalli Satyanarayana Raju Institute of Technology (NSRIT)","Visakhapatnam","Andhra Pradesh"],["Scope Global Skills University","Bhopal","Madhya Pradesh"],["Alard University","Pune","Maharashtra"],["Joy University","Tirunelveli","Tamil Nadu"],["BEST Innovation University","Anantapur","Andhra Pradesh"],["Takshashila University","Chennai-Pondicherry","Tamil Nadu"],["Chalapathi University","Guntur","Andhra Pradesh"],["Sanskriti University","Mathura","Uttar Pradesh"],["Aurora Deemed to be University","Hyderabad","Telangana"]];
  const STATES = [...new Set(UNIS.map(u => u[2]))].sort();

  const FAQ = [
    ['General', 'Is NIAT a university?', 'No. You earn a UGC-approved B.Tech from one of 35+ partner universities. NIAT is the industry-ready upskilling program you do alongside it.'],
    ['General', 'What will I learn?', 'AI/ML, Robotics and Data Science, in four phases: Decode, Develop, Architect and Launch.'],
    ['General', 'How do I join?', 'Apply for NAT 2027. You can also talk to a NIATian or a counsellor first.'],
    ['Outcomes', 'Do NIATians really get paid internships in 1st and 2nd year?', 'Yes. 200+ NIATians have done paid internships, earning ₹2.92 Cr+ in stipends so far.'],
    ['Outcomes', 'Are the 3,000+ hiring companies NIAT numbers?', 'No. That is NxtWave’s wider hiring network across its programs. NIATian results are shown separately.'],
    ['Outcomes', 'Is an internship or job guaranteed?', 'No. Outcomes depend on each learner’s effort and skills.'],
    ['Campus life', 'Is it only coding?', 'No. There are clubs (AI, Robotics, ICPC, Startup Cell), Dandiya nights, live stage fests, sports and cohort traditions.'],
    ['Campus life', 'Can I talk to a current student?', 'Yes. Book an unfiltered 15-minute 1-on-1 call with a NIATian.'],
    ['Hostels & safety', 'Are there hostels?', 'Hostel availability is shown for each partner campus, with dining and 24/7 safety.'],
    ['Hostels & safety', 'Can we visit first?', 'Yes. Book a campus visit before you decide.']
  ];

  const REELS = [
    ['student1', 'Student', 'Walking the Hall of Achievers'],
    ['student2', 'Student', 'A day in the studio'],
    ['student3', 'Student', 'Hackathon results night'],
    ['parent1', 'Parent', 'First visit to NIAT'],
    ['parent2', 'Parent', 'At the offer wall'],
    ['parent3', 'Parent', 'Dandiya night']
  ];

  window.NIAT_STOPS = [
    {
      id: 'gate', name: 'Main gate', sign: 'Main gate',
      title: 'Two years in, NIATians are already earning.',
      lede: 'NIAT is an upskilling program in AI/ML, Robotics and Data Science that you do alongside your UGC-approved B.Tech, at 35+ partner universities.',
      body: () => `
        <div class="stats">
          ${stat('₹2.92 Cr+', 'earned in stipends by NIATians')}
          ${stat('200+', 'NIATians in paid internships')}
          ${stat('100+', 'startups launched by NIATians')}
        </div>
        <p>Walk the campus to see where these numbers come from: the people, the projects, the fests and the hostels.</p>`
    },
    {
      id: 'goals', name: 'Crossroads', sign: 'What do you want to become?',
      title: 'What do you want to become?',
      lede: 'Pick a road. You’ll walk straight to the part of campus that’s about it.',
      body: () => `
        <div class="goals">
          <button data-go="internships">Get a paid internship early</button>
          <button data-go="startups">Start my own business</button>
          <button data-go="arena">Win national contests</button>
          <button data-go="projects">Build tech that solves real problems</button>
          <button data-go="studios">Get a top tech job</button>
        </div>`
    },
    {
      id: 'achievers', name: 'Hall of Achievers', sign: 'Hall of Achievers',
      title: 'What 1st and 2nd-year NIATians already did.',
      lede: 'Most students start thinking about this in their final year. These NIATians did it two years early.',
      body: () => `
        <div class="cards">
          ${card({ photo: 'aastha', lead: '2nd year → ISRO', big: 'BAH 2026 finalist', title: 'Aastha Gawas', cap: 'Selected by ISRO for the Bharatiya Antariksh Hackathon.' })}
          ${card({ photo: 'vedant', lead: '2nd year → OpenTelemetry', big: '₹1.2L US stipend', title: 'Vedant Malode', cap: '“Your rank doesn’t decide your story.”' })}
          ${card({ glyph: 'ICPC', tint: '#1D4ED8', lead: 'Competitive programming', big: '12 NIATians, 4 teams', title: 'ICPC Regionals', cap: 'Qualified for Amritapuri, Kanpur, Bengaluru and Sri Lanka.' })}
          ${card({ glyph: 'GSoC', tint: '#0F766E', lead: 'Open source', big: 'Selected', title: 'Google Summer of Code', cap: 'Sonika Chowdary Gutha.' })}
          ${card({ glyph: 'EditCo', tint: '#7F1D1D', lead: '2nd year → founders', big: '₹30L+ revenue', title: 'EditCo', cap: 'A startup built by 2nd-year NIATians.' })}
          ${card({ glyph: 'OpenAI', tint: '#1C2433', lead: 'Buildathon', big: '₹3.5L won', title: 'OpenAI Academy × NxtWave', cap: 'Buildathon winners.' })}
        </div>
        <h3>GRIT Awards 2026</h3>
        <div class="cards cards--small">
          ${[['grit0','Anubhav','NIU'],['grit4','G Tejaswi','NIAT Annamacharya'],['grit2','Mayank Dwivedi','NIAT CDU'],['grit6','Harshitha Shreeraj','NIAT S-VYASA'],['grit8','Kolla Indhu','NIAT Aurora'],['grit3','Dhanush Shenoy','NIAT Yenepoya']]
            .map(([p, n, c]) => card({ photo: p, big: n, title: c })).join('')}
        </div>`
    },
    {
      id: 'internships', name: 'Internship Tower', sign: 'Internship Tower',
      title: '200+ NIATians in paid internships.',
      lede: 'Together they have earned ₹2.92 Cr+ in stipends, many of them in their 1st and 2nd year.',
      body: () => `
        <div class="cards">
          ${card({ photo: 'vedant', lead: '2nd year → OpenTelemetry', big: '₹1.2L', title: 'Vedant Malode', cap: 'SDE intern, US stipend.' })}
          ${card({ photo: 'vaibhavi', lead: '2nd year → Deccan AI', big: '₹50,000', title: 'Vaibhavi', cap: 'SDE intern.' })}
        </div>
        <div class="stats">${stat('200+', 'paid internships')}${stat('₹2.92 Cr+', 'in stipends')}</div>
        ${note('Outcomes depend on each learner’s effort and skills. Enrollment in NIAT does not guarantee an internship or job.')}`
    },
    {
      id: 'startups', name: 'Startup Garage', sign: 'Startup Garage',
      title: '100+ startups launched by NIATians.',
      lede: 'Some started as a weekend build. One of them already has ₹30L+ in revenue.',
      body: () => `
        <div class="cards">
          ${card({ glyph: 'EditCo', tint: '#7F1D1D', lead: '2nd year → founders', big: '₹30L+ revenue', title: 'EditCo' })}
          ${card({ glyph: 'Nyronix', tint: '#334155', big: 'Nyronix', title: 'Student startup' })}
          ${card({ glyph: 'LMIH', tint: '#B45309', big: 'Let Make It Happen', title: 'Student startup' })}
          ${card({ glyph: 'Innfill', tint: '#0F766E', big: 'Innfill', title: 'Student startup' })}
        </div>`
    },
    {
      id: 'projects', name: 'Project Lab', sign: 'Project Lab',
      title: '2,080+ builds shipped by NIATians.',
      lede: 'AI apps, robots and hardware. You start building in week one.',
      body: () => `
        <div class="cards">
          ${card({ glyph: 'AI', tint: '#4338CA', lead: 'AI', big: 'NeuroNexas AI', title: 'Student project' })}
          ${card({ glyph: '+', tint: '#BE123C', lead: 'Health', big: 'AI Health Companion', title: 'Student project' })}
          ${card({ glyph: 'SOS', tint: '#B45309', lead: 'Hardware', big: 'Smart Helmet SOS', title: 'Student project' })}
        </div>
        <div class="stats">${stat('2,080+', 'shipped builds')}${stat('24 hrs', 'hackathons and demo days every semester')}</div>`
    },
    {
      id: 'arena', name: 'Hackathon Arena', sign: 'Hackathon Arena',
      title: 'Real stages. Real prize money.',
      lede: 'NIATians compete at national hackathons, ICPC and open-source programs.',
      body: () => `
        <div class="cards">
          ${card({ photo: 'ieeeWin', lead: 'Winner + runner-up', big: '₹45,000', title: 'IEEE Ignite Hackathon, Jaipur' })}
          ${card({ photo: 'itechno', lead: 'Innovation', big: '1st prize', title: 'ITECHNO ’26', cap: 'At Takshashila University.' })}
          ${card({ photo: 'hacktober', lead: 'Open source', big: '2nd prize', title: 'Hacktoberfest', cap: 'Varshini Pandi.' })}
          ${card({ glyph: 'OpenAI', tint: '#1C2433', lead: 'Buildathon', big: '₹3,50,000', title: 'OpenAI Academy × NxtWave', cap: 'Buildathon winners.' })}
        </div>
        <div class="stats">${stat('12 · 4', 'NIATians and teams at the ICPC Regionals')}</div>`
    },
    {
      id: 'fest', name: 'Fest Ground', sign: 'Fest Ground',
      title: 'A real student life, not a coding factory.',
      lede: 'Dandiya nights, live stage fests, sports and cohort traditions.',
      body: () => `
        <ul class="pillars">
          <li><b>Build</b>24-hr hackathons, robotics and hardware labs, demo days</li>
          <li><b>Learn</b>Studios, mentors on the floor, masterclasses</li>
          <li><b>Compete</b>ICPC, IEEE, GSoC and national buildathons</li>
          <li><b>Celebrate</b>Dandiya nights, live stage fests, sports, cohort traditions</li>
          <li><b>Clubs</b>AI, Robotics, ICPC and the Startup Cell</li>
        </ul>
        <div class="cards cards--small">
          ${card({ photo: 'ieee2', big: 'On stage', title: 'IEEE Ignite' })}
          ${card({ photo: 'ieeeRun', big: 'Team night', title: 'Hackathon crew' })}
        </div>`
    },
    {
      id: 'hostels', name: 'Hostels', sign: 'Hostels',
      title: 'Where NIATians live.',
      lede: 'Campuses with hostels, dining, libraries and 24/7 safety.',
      body: () => `
        <ul class="pillars">
          <li><b>Live</b>Hostels, dining and libraries on campus</li>
          <li><b>Safe</b>24/7 safety on every partner campus</li>
          <li><b>Check</b>Hostel availability is listed for each partner campus</li>
        </ul>
        <div class="callout">
          <p><b>Ask a NIATian, unfiltered.</b> Book a 15-minute 1-on-1 call with a current student and ask anything.</p>
          <a class="btn" href="#talk" data-go="admissions">Book a call</a>
        </div>`
    },
    {
      id: 'studios', name: 'Studio Block', sign: 'Studio Block',
      title: 'Four phases. Industry-ready by Year 2.',
      lede: 'This is how a 12th grader gets to a paid internship by 2nd year.',
      body: () => `
        <ol class="phases">
          <li><b>Decode</b><small>Year 1</small><span>Foundations of AI and intelligent systems. You build from week one.</span></li>
          <li><b>Develop</b><small>Year 2</small><span>Design AI systems and agents, and earn your first stipend.</span></li>
          <li><b>Architect</b><small>Year 3</small><span>Deep learning, vision and production AI.</span></li>
          <li><b>Launch</b><small>Year 4</small><span>Physical AI, robotics and autonomy. Ship it for real.</span></li>
        </ol>
        <div class="stats">
          ${stat('Min. ₹30,000', 'paid real-world industry project')}
          ${stat('₹100 Cr', 'AI tokens and compute allocation')}
          ${stat('IIT Kharagpur', 'OCN micro-specialisations')}
        </div>
        <p>Masterclasses with mentors from NVIDIA, X, IBM, Amazon and Kotak.</p>
        <h3>Industry-Ready Certificate</h3>
        <p>An industry-recognised NIAT credential plus IIT Kharagpur OCN micro-specialisations, earned alongside your partner university’s UGC-approved degree.</p>
        <table class="vs">
          <thead><tr><th></th><th>With NIAT</th><th>B.Tech only</th></tr></thead>
          <tbody>
            <tr><td>How you learn</td><td>Build in studios, mentors on the floor</td><td>Mostly lectures</td></tr>
            <tr><td>Paid internships</td><td>From 1st and 2nd year</td><td>Usually later, if at all</td></tr>
            <tr><td>Industry project</td><td>Min. ₹30,000, paid</td><td>Academic projects</td></tr>
            <tr><td>AI compute</td><td>₹100 Cr AI token allocation</td><td>Not included</td></tr>
            <tr><td>You graduate with</td><td>UGC degree, industry-ready certificate, IIT-KGP OCN</td><td>UGC degree</td></tr>
          </tbody>
        </table>`
    },
    {
      id: 'voices', name: 'Voices Theatre', sign: 'Voices Theatre',
      title: 'Hear it from them.',
      lede: 'Three students and three parents, in their own words.',
      body: () => `
        <div class="reels">
          ${REELS.map(([f, who, t]) => `
            <figure class="reel">
              <video src="../assets/reels/${f}.mp4" poster="../assets/reels/${f}.jpg" muted loop playsinline preload="none"></video>
              <button class="reel-play" aria-label="Play: ${t}"></button>
              <figcaption><b>${who}</b>${t}<small>Sample clip. Real video coming soon.</small></figcaption>
            </figure>`).join('')}
        </div>`
    },
    {
      id: 'unis', name: 'University Map', sign: 'University Map',
      title: '35+ UGC-approved partner universities.',
      lede: 'You earn your B.Tech from a partner university and do NIAT alongside it. Pick a state.',
      body: () => `
        <div class="filter" role="group" aria-label="Filter by state">
          <button aria-pressed="true" data-st="">All</button>
          ${STATES.map(s => `<button aria-pressed="false" data-st="${s}">${s}</button>`).join('')}
        </div>
        <ul class="unis">
          ${UNIS.map(([n, c, s]) => `<li data-st="${s}"><b>${n}</b><span>${c ? c + ", " : ""}${s}</span><em>UGC recognised</em></li>`).join('')}
        </ul>
        ${note('Not sure which one? After NAT, a counsellor suggests universities that match your goals.')}`
    },
    {
      id: 'trust', name: 'Trust Hall', sign: 'Trust Hall',
      title: 'Who guides NIATians, and who backs them.',
      lede: 'Advisors, mentors and collaborations behind the program.',
      body: () => `
        <ul class="pillars">
          <li><b>Advisors</b>Dr. S. S. Mantha, former AICTE Chairman. Dr. Sandeep Sancheti, former NIT Director.</li>
          <li><b>Mentors</b>Mentors from NVIDIA, X, IBM, Amazon and Kotak, plus live masterclasses</li>
          <li><b>Collaborations</b>OpenAI Academy and BASE44</li>
          <li><b>Recognition</b>Featured on Shark Tank India</li>
        </ul>`
    },
    {
      id: 'nxtwave', name: 'NxtWave Pavilion', sign: 'NxtWave Pavilion',
      title: '3,000+ companies have hired NxtWave learners.',
      lede: 'NIAT is part of NxtWave. This is NxtWave’s wider hiring network, on track for 5,000+ companies.',
      body: () => `
        <div class="stats">${stat('3,000+', 'companies have hired NxtWave learners')}${stat('5,000+', 'companies the network is on track for')}</div>
        ${note('These outcomes span all NxtWave programs, not only NIAT. NIATian numbers are the ones in the Hall of Achievers and the Internship Tower.')}`
    },
    {
      id: 'admissions', name: 'Admissions', sign: 'Admissions office',
      title: 'Your turn. NAT 2027 enrollments are open.',
      lede: 'Apply now, or talk to someone first.',
      body: () => `
        <div class="ctas" id="talk">
          <a class="btn btn--big" href="#apply">Apply for NAT 2027</a>
          <a class="btn btn--line" href="#talk">Talk to a NIATian</a>
          <a class="btn btn--line" href="#visit">Book a campus visit</a>
        </div>
        <h3>Questions families ask</h3>
        <div class="faq-tabs" role="tablist">
          ${[...new Set(FAQ.map(f => f[0]))].map((c, i) => `<button role="tab" aria-selected="${i === 0}" data-cat="${c}">${c}</button>`).join('')}
        </div>
        <div class="faqs">
          ${FAQ.map(([c, q, a]) => `<details data-cat="${c}"><summary>${q}</summary><p>${a}</p></details>`).join('')}
        </div>`
    }
  ];
})();
