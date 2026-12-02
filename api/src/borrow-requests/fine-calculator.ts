/**
 * Charge for each started 24-hour period after the due date.
 * Rates are expressed in the application's chosen currency per day.
 */
export function calculateFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay = 10,
): number {
  const dueTime = dueDate.getTime();
  const returnTime = returnDate.getTime();

  if (!Number.isFinite(dueTime) || !Number.isFinite(returnTime)) {
    throw new RangeError('Due and return dates must be valid dates');
  }
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new RangeError('The daily fine rate must be a non-negative number');
  }

  const millisecondsPerDay = 24 * 60 * 60 * 1000;
  const daysLate = Math.max(
     0,
    Math.ceil((returnTime - dueTime) / millisecondsPerDay),
  );

  return daysLate * ratePerDay;
}
