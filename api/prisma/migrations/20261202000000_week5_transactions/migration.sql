-- Add Week 5 records without changing or removing existing data.
CREATE TYPE "BorrowStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'BORROWED', 'RETURNED', 'OVERDUE', 'CANCELLED');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID');

CREATE TABLE "BorrowRequest" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "bookId" INTEGER NOT NULL,
  "bookTitle" TEXT NOT NULL,
  "bookAuthor" TEXT NOT NULL,
  "status" "BorrowStatus" NOT NULL DEFAULT 'REQUESTED',
  "requestDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "dueDate" TIMESTAMP(3),
  "returnDate" TIMESTAMP(3),
  "fineAmount" INTEGER NOT NULL DEFAULT 0,
  "finePaid" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "BorrowRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Space" (
  "id" SERIAL NOT NULL,
  "name" TEXT NOT NULL,
  "capacity" INTEGER NOT NULL,
  CONSTRAINT "Space_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Booking" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "spaceId" INTEGER NOT NULL,
  "date" TEXT NOT NULL,
  "startTime" TEXT NOT NULL,
  "endTime" TEXT NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "FinePayment" (
  "id" SERIAL NOT NULL,
  "borrowRequestId" INTEGER NOT NULL,
  "reference" TEXT NOT NULL,
  "amountMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'KES',
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "checkoutUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FinePayment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BorrowRequest_userId_requestDate_idx" ON "BorrowRequest"("userId", "requestDate");
CREATE INDEX "BorrowRequest_bookId_idx" ON "BorrowRequest"("bookId");
CREATE INDEX "BorrowRequest_status_idx" ON "BorrowRequest"("status");
-- A patron can have at most one active request for a given book.
CREATE UNIQUE INDEX "BorrowRequest_one_active_per_user_book"
  ON "BorrowRequest"("userId", "bookId")
  WHERE "status" IN ('REQUESTED', 'APPROVED', 'BORROWED', 'OVERDUE');
CREATE UNIQUE INDEX "Space_name_key" ON "Space"("name");
CREATE INDEX "Booking_spaceId_date_status_startTime_idx" ON "Booking"("spaceId", "date", "status", "startTime");
CREATE INDEX "Booking_userId_idx" ON "Booking"("userId");
CREATE UNIQUE INDEX "FinePayment_borrowRequestId_key" ON "FinePayment"("borrowRequestId");
CREATE UNIQUE INDEX "FinePayment_reference_key" ON "FinePayment"("reference");

ALTER TABLE "BorrowRequest" ADD CONSTRAINT "BorrowRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BorrowRequest" ADD CONSTRAINT "BorrowRequest_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_spaceId_fkey" FOREIGN KEY ("spaceId") REFERENCES "Space"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FinePayment" ADD CONSTRAINT "FinePayment_borrowRequestId_fkey" FOREIGN KEY ("borrowRequestId") REFERENCES "BorrowRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
