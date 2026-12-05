// Built-in worlds shown when the story server cannot be reached and nothing is cached yet,
// so the landing page always has something real to show. Replaced as soon as the server answers.
export const SHOWCASE = [
  {
    id: 'rickshaw_accident',
    title: 'The Rickshaw Accident',
    subtitle: 'Shahrah-e-Faisal, Karachi',
    background_image: '/background/rickshaw-accident.jpg',
    description: 'Late afternoon on Shahrah-e-Faisal near Karachi Airport. A white BMW with a dented door blocks one lane, a green rickshaw with a bent bumper blocks the other, and fifteen strangers have already picked a side.',
    characters: [
      { key: 'saleem', name: 'Saleem', label: 'Saleem (rickshaw driver)' },
      { key: 'ahmed', name: 'Ahmed Malik', label: 'Ahmed Malik (BMW owner)' },
      { key: 'raza', name: 'Constable Raza', label: 'Constable Raza (traffic police)' },
      { key: 'jameel', name: 'Uncle Jameel', label: 'Uncle Jameel (bystander)' },
    ],
    runCount: 0, completedRuns: [], languages: ['urdu', 'english'],
  },
  {
    id: 'khaali_degche_aur_hungama',
    title: 'Khaali Degche Aur Hungama',
    subtitle: 'A wedding hall, Lahore',
    background_image: '/background/wedding-hall.jpg',
    description: 'The biryani runs out halfway through the baraat. The caterer, the bride’s uncle and the groom’s mother all have someone to blame.',
    characters: [
      { key: 'caterer', name: 'The caterer' },
      { key: 'uncle', name: 'Bride’s uncle' },
      { key: 'mother', name: 'Groom’s mother' },
    ],
    runCount: 0, completedRuns: [], languages: ['urdu'],
  },
];
