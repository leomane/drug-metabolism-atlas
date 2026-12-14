/**
 * The button that opens and closes a panel's extra matter on a phone, where
 * the sheet starts closed so the picture shows. On the fork that matter is
 * the figure, and closing it is how to see the body again. Everywhere else
 * it is notes: a step's, or on the way down what in a drawing is to scale.
 */
export const TOGGLE = {
  notes: { closed: 'Notes', open: 'Hide notes' },
  fork: { closed: 'Figure', open: 'See the body' },
} as const;
