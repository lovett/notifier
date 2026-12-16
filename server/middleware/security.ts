import type { NextFunction, Request, Response } from 'express';

type CspDirective = 'connect-src' | 'default-src' | 'img-src' | 'script-src' | 'style-src';
type CspParams = Record<CspDirective, string[]>;

const cspQuotables = ['self', 'none', 'unsafe-inline', 'unsafe-eval'];

export default function (
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const config = req.app.locals.config;

    // Clickjacking - https://www.owasp.org/index.php/Clickjacking
    res.setHeader('X-Frame-Options', 'DENY');

    // Content security policy - http://content-security-policy.com
    const csp = {
        'connect-src': ['self', 'data:', 'unsafe-inline'],
        'default-src': ['self'],
        'img-src': ['self', 'data:'],
        'script-src': ['self', 'data:', 'unsafe-inline'],
        'style-src': ['self', 'unsafe-inline'],
    } satisfies CspParams;

    if (config.NOTIFIER_BADGE_BASE_URL.startsWith('http')) {
        try {
            const parsedUrl = new URL(config.NOTIFIER_BADGE_BASE_URL);
            csp['img-src'].push(parsedUrl.host);
        } catch (_error) {
            console.error('Could not parse NOTIFIER_BADGE_BASE_URL as a URL');
        }
    }

    const cspString = Object.entries(csp).reduce((acc, [k, v]) => {
        const quotedValues = v.map((value: string) => {
            if (cspQuotables.indexOf(value) === -1) return value;
            return `'${value}'`
        });

        const joinedValues = quotedValues.join(' ');

        return `${acc}${k} ${joinedValues}; `
    }, '');

    res.setHeader('Content-Security-Policy', cspString);

    next();
}
