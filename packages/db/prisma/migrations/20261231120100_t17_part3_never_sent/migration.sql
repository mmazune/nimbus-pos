-- T17 part 3: every delivery the pretend sender marked SENT never left the machine (its email was
-- one line in a log, also when a mail server was set). They are marked as never sent, with why.
UPDATE "alert_deliveries"
   SET "status" = 'NEVER_SENT',
       "failure_reason" = 'PRETEND_SENDER',
       "sent_at" = NULL,
       "last_error" = 'Marked sent before T17 by a sender that only wrote a log line; it never left'
 WHERE "status" = 'SENT';
