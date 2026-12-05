/*
 * The questionnaire: 5 chapters × 5 questions, 4 options each.
 *
 * IMPORTANT: the same questions and options also live in
 * apps-script/Code.gs (that copy decides what is written to the sheet).
 * If you change any wording here, make the same change there.
 */
window.SURVEY_DATA = {
  chapters: [
    {
      name: 'You & perfume',
      area: 'Consumer profile and perfume usage',
      blurb: 'Who you are and where perfume fits into your day.',
      color: '#ff5f8f',
    },
    {
      name: 'How you shop',
      area: 'Purchasing habits and budget',
      blurb: 'How often you buy, what you spend and where.',
      color: '#ff8a8a',
    },
    {
      name: 'Brands & ads',
      area: 'Brand awareness and advertising influence',
      blurb: 'How you discover, trust and pick a brand.',
      color: '#ffab84',
    },
    {
      name: 'Scent & bottle',
      area: 'Fragrance and product preferences',
      blurb: 'Lasting power, formats, packaging and ingredients.',
      color: '#ffc98a',
    },
    {
      name: 'Making the choice',
      area: 'Factors affecting perfume-buying decisions',
      blurb: 'What makes you try, buy or walk away.',
      color: '#ffe3a8',
    },
  ],

  questions: [
    // Chapter 1 — Consumer profile and perfume usage
    { id: 'q1', chapter: 0, text: 'What is your age group?',
      options: ['10–12 years', '13–15 years', '16–18 years', '19–20 years'] },
    { id: 'q2', chapter: 0, text: 'How often do you use perfume?',
      options: ['Daily', '3–4 times a week', 'Occasionally', 'Never'] },
    { id: 'q3', chapter: 0, text: 'What is your main reason for using perfume?',
      options: ['To feel fresh', 'To improve confidence', 'To create a good impression', 'For special occasions'] },
    { id: 'q4', chapter: 0, text: 'Which type of fragrance do you prefer?',
      options: ['Floral', 'Fruity', 'Fresh/Citrus', 'Woody/Musky'] },
    { id: 'q5', chapter: 0, text: 'On which occasions do you usually wear perfume?',
      options: ['School/College', 'Outings', 'Parties and celebrations', 'Every day'] },

    // Chapter 2 — Purchasing habits and budget
    { id: 'q6', chapter: 1, text: 'How often do you purchase perfumes?',
      options: ['Every month', 'Every 2–3 months', 'Every 6 months', 'Only when needed'] },
    { id: 'q7', chapter: 1, text: 'What is your preferred budget for a perfume?',
      options: ['Below ₹200', '₹200–₹500', '₹501–₹1,000', 'Above ₹1,000'] },
    { id: 'q8', chapter: 1, text: 'Where do you prefer to buy perfumes?',
      options: ['Online shopping platforms', 'Shopping malls', 'Perfume specialty stores', 'Local shops'] },
    { id: 'q9', chapter: 1, text: 'What is the most important factor when buying perfume?',
      options: ['Fragrance', 'Price', 'Brand', 'Customer reviews'] },
    { id: 'q10', chapter: 1, text: 'Who influences your perfume choices the most?',
      options: ['Friends', 'Family', 'Social media influencers', 'My own preference'] },

    // Chapter 3 — Brand awareness and advertising influence
    { id: 'q11', chapter: 2, text: 'How do you usually discover new perfume brands?',
      options: ['Social media', 'Friends and family', 'Advertisements', 'Online shopping platforms'] },
    { id: 'q12', chapter: 2, text: 'What makes you trust a perfume brand?',
      options: ['Customer reviews', 'Brand reputation', 'Recommendations', 'Personal experience'] },
    { id: 'q13', chapter: 2, text: 'Do celebrity endorsements influence your perfume purchases?',
      options: ['Definitely', 'Sometimes', 'Rarely', 'Never'] },
    { id: 'q14', chapter: 2, text: 'Which type of perfume advertisement attracts you the most?',
      options: ['Social media advertisements', 'Celebrity advertisements', 'Discount and offer advertisements', 'Product demonstrations and reviews'] },
    { id: 'q15', chapter: 2, text: 'What would encourage you to try a new perfume brand?',
      options: ['Affordable price', 'Attractive packaging', 'Positive reviews', 'Unique fragrances'] },

    // Chapter 4 — Fragrance and product preferences
    { id: 'q16', chapter: 3, text: 'How long would you prefer your perfume fragrance to last?',
      options: ['1–2 hours', '3–4 hours', '5–8 hours', 'More than 8 hours'] },
    { id: 'q17', chapter: 3, text: 'Which perfume format do you prefer?',
      options: ['Spray', 'Roll-on', 'Perfume oil', 'Solid perfume'] },
    { id: 'q18', chapter: 3, text: 'How important is perfume packaging to you?',
      options: ['Very important', 'Somewhat important', 'Slightly important', 'Not important'] },
    { id: 'q19', chapter: 3, text: 'Would you prefer perfumes made with natural ingredients?',
      options: ['Definitely yes', 'Probably yes', 'Not sure', 'No preference'] },
    { id: 'q20', chapter: 3, text: 'What might make you stop purchasing a particular perfume?',
      options: ['High price', 'Short-lasting fragrance', 'Unpleasant smell', 'Poor quality'] },

    // Chapter 5 — Factors affecting perfume-buying decisions
    { id: 'q21', chapter: 4, text: 'Would you like to try a perfume before purchasing it?',
      options: ['Definitely', 'Probably', 'Not sure', 'No'] },
    { id: 'q22', chapter: 4, text: 'Would you purchase a perfume based on someone’s recommendation?',
      options: ['Definitely', 'Probably', 'Only after trying it', 'No'] },
    { id: 'q23', chapter: 4, text: 'What bottle size do you prefer?',
      options: ['Below 30 ml', '30–50 ml', '51–100 ml', 'Above 100 ml'] },
    { id: 'q24', chapter: 4, text: 'Would you be interested in creating a personalized perfume with your preferred fragrance?',
      options: ['Definitely', 'Probably', 'Maybe', 'No'] },
    { id: 'q25', chapter: 4, text: 'Which feature matters most to you when choosing a perfume?',
      options: ['Long-lasting fragrance', 'Affordable price', 'Pleasant smell', 'Good ingredients'] },
  ],
};
