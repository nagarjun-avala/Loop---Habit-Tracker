/**
 * Column layout shared by the Habits page's group headings and rows, so the headings line up with the rows.
 * The name takes whatever is left; the other columns appear as the screen has room for them:
 *   phones/tablets: name, actions (streak from 640px)   laptops (1024px+): + how often   wide screens (1280px+): + last 7 days
 * Every column except the name has a fixed width, which is what keeps separate rows aligned.
 */
export const HABIT_COLUMNS =
  "sm:grid sm:grid-cols-[minmax(0,1fr)_7rem_11.25rem] sm:items-center sm:gap-4 lg:grid-cols-[minmax(0,1fr)_8.5rem_6.5rem_9.25rem] xl:grid-cols-[minmax(0,1fr)_10rem_6.5rem_7rem_11.25rem]";
