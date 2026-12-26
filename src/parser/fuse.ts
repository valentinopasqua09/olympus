/** No message may ever hold the app: a loop that turns too long stops, and what is left is read as it is. The tests check that it never happens. */
export const fuse = { blown: 0 };
