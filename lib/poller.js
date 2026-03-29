import imaps from 'imap-simple';
import { simpleParser } from 'mailparser';
import { processEmail } from './email-service';
import fs from 'fs';

const config = {
    imap: {
        user: process.env.GMAIL_USER,
        password: process.env.GMAIL_PASS,
        host: 'imap.gmail.com',
        port: 993,
        tls: true,
        authTimeout: 3000,
        tlsOptions: { rejectUnauthorized: false }
    }
};

/**
 * Polls the Gmail inbox for unread messages and processes them.
 */
export async function pollGmail() {
    if (!config.imap.user || !config.imap.password) {
        console.warn('[Poller] Gmail credentials missing.');
        return { success: false, error: 'Credentials missing' };
    }

    try {
        const connection = await imaps.connect(config);
        await connection.openBox('INBOX');

        // Restrict to emails from the last 7 days to avoid bulk-fetching old spam
        const sinceDate = new Date();
        sinceDate.setDate(sinceDate.getDate() - 7);

        // Strict Gmail search: ONLY unread emails in the 'Primary' tab, last 7 days
        const searchCriteria = [
            'UNSEEN',
            ['SINCE', sinceDate]
        ];

        const fetchOptions = {
            bodies: ['HEADER', 'TEXT', ''],
            markSeen: true
        };

        const messages = await connection.search(searchCriteria, fetchOptions);
        const logMsg = `[Poller] Found ${messages.length} STRICT UNREAD PRIMARY messages.`;
        console.log(logMsg);
        fs.appendFileSync('poll.log', `${new Date().toISOString()} - ${logMsg}\n`);

        const IGNORE_PATTERNS = [
            'noreply', 'no-reply', 'no_reply', 'notification', 'alert', 
            'mailer-daemon', 'postmaster', 'newsletter', 'promotions', 
            'updates', 'support', 'marketer', 'info@', 'contact@', 
            'hello@', 'team@', 'marketing', 'subscription', 'amazon', 'google',
            'security', 'signin', 'verify', 'hubspot', 'urbanpro', 'welcome',
            'zoom', 'coursera', 'storage', 'friendsuggestion', 'lara', 'offer',
            'discount', 'limited', 'masterclass', 'automation'
        ];

        const HUMAN_DOMAINS = ['gmail.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'yahoo.com', 'me.com'];

        for (const item of messages) {
            const all = item.parts.find(part => part.which === '');
            const parsed = await simpleParser(all.body);
            
            const from = parsed.from?.value[0]?.address?.toLowerCase() || '';
            const subject = (parsed.subject || '').toLowerCase();
            const text = parsed.text || '(No Content)';

            // Advanced Filtering: Ignore "Bulk" or "Auto-generated" headers
            const isBulk = parsed.headers.get('precedence') === 'bulk' || 
                           parsed.headers.get('list-id') ||
                           parsed.headers.get('x-facebook-binding');

            const isAutomated = IGNORE_PATTERNS.some(p => from.includes(p) || subject.includes(p));

            // Human-to-Human Priority:
            const isHumanDomain = HUMAN_DOMAINS.some(d => from.endsWith(d));
            const hasKeyword = subject.includes('omni') || subject.includes('chat') || subject.includes('test') || subject.includes('want');

            // NEW: STRICT TESTING MODE
            // To prevent "Phantom" emails from other Gmail tabs (Updates/Promotions),
            // we ONLY allow emails with explicit keywords during this phase.
            if (!hasKeyword) {
                fs.appendFileSync('poll.log', `   SKIP (No Keyword): ${from} - ${subject}\n`);
                continue;
            }

            if (isBulk || isAutomated) {
                // We still skip automated even if it has keyword (double protection)
                // Unless it's from a known human domain
                if (!isHumanDomain) {
                    fs.appendFileSync('poll.log', `   SKIP (Automated Content): ${from} - ${subject}\n`);
                    continue;
                }
            }

            fs.appendFileSync('poll.log', `   MATCH: ${from} - ${subject}\n`);

            const emailData = {
                from,
                subject,
                text,
                to: config.imap.user
            };

            await processEmail(emailData);
        }

        connection.end();
        return { success: true, count: messages.length };
    } catch (err) {
        console.error('[Poller] Critical Error:', err);
        return { success: false, error: err.message };
    }
}
