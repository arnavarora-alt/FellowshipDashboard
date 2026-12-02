// Form definitions. Swap or extend fields here; every form on the site reads from this file.

export const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Chandigarh', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

// "List Your Event on the Under25 App". Page 1 mirrors the Google Form; the event details section is ours.
export const EVENT_FORM = [
  { name: 'name', label: 'Your name', required: true },
  { name: 'whatsapp', label: 'Your WhatsApp number', type: 'tel', required: true, placeholder: 'We’ll reach out here if anything needs sorting before your event goes live' },
  { name: 'college', label: 'Your college name', required: true },
  { name: 'city', label: 'College city', required: true },
  { name: 'state', label: 'College state', type: 'select', options: STATES, required: true },
  { name: 'title', label: 'Event name', required: true, placeholder: 'Club Orientation' },
  { name: 'kind', label: 'Type of event', type: 'select', required: true, options: ['Orientation', 'Drive or cause', 'Competition', 'Open mic', 'Workshop', 'Sporting League', 'Networking', 'Other'] },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'start', label: 'Start time', type: 'time', required: true, default: '15:00' },
  { name: 'end', label: 'End time', type: 'time', default: '17:00' },
  { name: 'venue', label: 'Venue', required: true },
  { name: 'cap', label: 'Expected attendees', type: 'number', required: true },
  { name: 'ticketing', label: 'Ticketing', type: 'select', options: ['Free', 'Paid tickets'], required: true, default: 'Free' },
  { name: 'price', label: 'Ticket price in ₹ (if paid)', type: 'number' },
  { name: 'text', label: 'What is the event about?', type: 'textarea', required: true },
  { name: 'poster', label: 'Poster or banner link (Drive, Canva…)', placeholder: 'https://' },
];

export const EXECUTED_FORM = [
  { name: 'attendees', label: 'How many people attended?', type: 'number', required: true },
  { name: 'description', label: 'What happened at the event?', type: 'textarea', required: true },
  { name: 'drive', label: 'Drive link with all the event photos', required: true, placeholder: 'https://drive.google.com/…' },
  { name: 'instagram', label: 'Instagram post link (shown on Home, people are sent here)', required: true, placeholder: 'https://www.instagram.com/p/…' },
];

export const SUMMIT_FORM = [
  { name: 'date', label: 'Ideal summit date', type: 'date', required: true },
  { name: 'attendees', label: 'Expected number of attendees', type: 'number', required: true },
  { name: 'capacity', label: 'Auditorium capacity', type: 'number', required: true },
  { name: 'setting', label: 'Auditorium: indoor or outdoor', type: 'select', options: ['Indoor', 'Outdoor'], required: true },
  { name: 'ticketing', label: 'Ticketed or unticketed summit', type: 'select', options: ['Ticketed summit', 'Unticketed summit'], required: true },
  { name: 'drive', label: 'Drive link with photos of the auditorium', required: true, placeholder: 'https://drive.google.com/…' },
];

export const CRED_FORM = [
  { name: 'handle', label: 'Club page handle', required: true, placeholder: '@under25.yourcampus' },
  { name: 'platform', label: 'Platform', type: 'select', options: ['Instagram'], default: 'Instagram', required: true },
  { name: 'login', label: 'Login ID (username or email)', required: true },
  { name: 'pw', label: 'Password', type: 'password', required: true },
];

// Monthly insight form: same questions, same order and same sections as the Under25 Google Form.
// (Google's file-upload questions are Drive links here, because photos and screenshots are not stored on the dashboard.)
const YN = ['Yes', 'No'];
export const INSIGHT_SECTIONS = [
  {
    title: 'Under25 Campus Fellowship | Monthly Insights',
    intro: 'Hello Fellows, we see that you have been absolutely killing it in the Campus Fellowship and we couldn’t be more thrilled. To keep growing it, we need to stop and gather insights on how far we have come. Use this form to submit this month’s insights.\n\nPlease note: regardless of whether you have an active page, a private page, or no Instagram page, you are required to fill this form by the deadline. Failure to do so will count as a strike.',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'phone', label: 'Phone Number', type: 'tel', required: true },
      { name: 'email', label: 'Personal Email ID', type: 'email', required: true },
      { name: 'college', label: 'College Name', required: true },
    ],
  },
  {
    title: 'Health Check: Campus Club Insights',
    fields: [
      { name: 'leadsRecruited', label: 'Is your 12 people Leads team recruited?', help: '(Includes heads & leads)', type: 'radio', options: YN, required: true },
      { name: 'coreMembers', label: 'How many core members does your team have?', help: '(Includes 40 cores layer)', type: 'number', required: true },
      { name: 'crewMembers', label: 'How many crew members does your team have?', help: '(Does not include the Community layer below the core team)', type: 'number', required: true },
      { name: 'communityMembers', label: 'How many community members does your team have?', help: 'This includes your regular event attendees.', type: 'number', required: true },
      { name: 'whatsappLink', label: 'Attach the link to your Under25 club whatsapp community', placeholder: 'https://chat.whatsapp.com/…', required: true },
      { name: 'takeoffCall', label: 'Have you had your team takeoff call with Under25 yet?', help: 'These calls are to train your team members for their roles!', type: 'radio', options: YN, required: true },
      { name: 'takeoffDate', label: 'What is your preferred date and time for the takeoff call?', help: 'Write "Already done" if the call is done with your team.', required: true },
    ],
  },
  {
    title: 'Health Check: Community Experience Insights',
    fields: [
      { name: 'conducted', label: 'Have you conducted any Community events/Experiences?', help: '(Only Under25 events will count)', type: 'radio', options: YN, required: true },
      { name: 'eventsCount', label: 'How many Events or Experiences have you conducted?', type: 'number', required: true },
      { name: 'eventsDetail', label: 'What events did you conduct? Be as detailed as you can!', type: 'textarea', required: true },
      { name: 'totalAttendees', label: 'How many total attendees of all events combined?', type: 'number', required: true },
      { name: 'eventPictures', label: 'Submit some pictures of the events! (Drive link)', placeholder: 'https://drive.google.com/…' },
      { name: 'plannedNext', label: 'What are the Events and Experiences that you have planned for next month?', help: '(List down below with dates)', required: true },
    ],
  },
  {
    title: 'Health Check: Instagram Page Insights',
    fields: [
      { name: 'hasInstagram', label: 'Do you have an Instagram page for your campus?', type: 'radio', options: YN, required: true },
      { name: 'pageStatus', label: 'Current status of your Instagram Page', help: 'Choose carefully', type: 'select', options: ['Active page', 'Private page', 'No Instagram page', 'Other'], required: true, other: true },
    ],
  },
  {
    title: 'Health Check: Instagram Page Insights',
    fields: [
      { name: 'igUsername', label: 'Your Campus Page Instagram Username', required: true },
      { name: 'igUrl', label: 'Your Campus Page Instagram URL', required: true, placeholder: 'https://www.instagram.com/…' },
      { name: 'followers', label: 'Total number of followers', type: 'number', required: true },
      { name: 'reels', label: 'Number of reels posted', help: 'During this month', type: 'number', required: true },
      { name: 'posts', label: 'Total number of static posts', help: '(This is excluding the reels) During this month', type: 'number', required: true },
      { name: 'stories', label: 'Total number of stories posted', help: 'During this month', type: 'number', required: true },
      { name: 'views', label: 'Overall views on the page', help: 'Get this from the professional dashboard (Filter to 30 days)', type: 'number', required: true },
      { name: 'viewers', label: 'Overall viewers on the page', help: 'Get this from the professional dashboard', type: 'number', required: true },
      { name: 'profileVisits', label: 'Overall profile visits on the page', help: 'Get this from the professional dashboard (Filter to 30 days)', type: 'number', required: true },
      { name: 'netFollowers', label: 'Net followers on the page', help: '(from professional dashboard)', type: 'number', required: true },
      { name: 'interactions', label: 'Overall Interactions on the page', help: 'Get this from the professional dashboard (Filter to 30 days)', type: 'number', required: true },
      { name: 'likes', label: 'Total number of likes', help: 'Get this from the professional dashboard (Filter to 30 days)', type: 'number', required: true },
      { name: 'comments', label: 'Total number of comments', help: 'Get this from the professional dashboard (Filter to 30 days)', type: 'number', required: true },
      { name: 'topReelViews', label: 'Total number of views', help: '(on the top performing reel)', type: 'number', required: true },
      { name: 'topReelLink', label: 'Link to your top performing reel', required: true, placeholder: 'https://www.instagram.com/reel/…' },
      { name: 'topReelLikes', label: 'Total number of likes', help: '(on the top performing reel)', type: 'number', required: true },
      { name: 'topReelShares', label: 'Total number of shares', help: '(on the top performing reel)', type: 'number', required: true },
      { name: 'whyWorked', label: 'Why do you think this worked?', type: 'textarea', required: true },
      { name: 'screenshotFollowers', label: 'Screenshot of total followers (Drive link)', help: '(Filter the days as Last 30 days)', required: true, placeholder: 'https://drive.google.com/…' },
      { name: 'screenshotDashboard', label: 'Screenshot of Professional Dashboard (Drive link)', help: '(Filter the days as Last 30 days)', required: true, placeholder: 'https://drive.google.com/…' },
      { name: 'anythingElse', label: 'Anything else you want to tell us?', type: 'textarea', required: true },
    ],
  },
];
export const INSIGHT_FORM = INSIGHT_SECTIONS.flatMap((s) => s.fields);

export const SUCCESSOR_FORM = [
  { name: 'name', label: 'Their name', required: true },
  { name: 'email', label: 'Their email', type: 'email', required: true },
  { name: 'phone', label: 'Their phone number', type: 'tel', required: true },
  { name: 'college', label: 'Their college', required: true },
  { name: 'reason', label: 'Why are you handing over?', type: 'select', options: ['Moving on from Under25', 'My tenure has ended'], required: true },
  { name: 'handover', label: 'Handover date', type: 'date', required: true },
  { name: 'why', label: 'Why are they the right person?', type: 'textarea', required: true },
];

export const CLUB_AWARD_FORM = [
  { name: 'club', label: 'Under25 club name', required: true },
  { name: 'category', label: 'Award category', type: 'select', options: ['Superlatives', 'Brand awards', 'Big Bang awards', 'Do it for the Gram', 'Critique awards', 'Backbone awards'], required: true },
  { name: 'proof', label: 'Link to your proof folder', required: true, placeholder: 'https://' },
  { name: 'summary', label: 'Why does your club deserve it?', type: 'textarea', required: true },
];
