export interface JsonLdProps {
  data: object;
}

/**
 * Server-only JSON-LD emitter. Escapes "<" so a string value can never close the
 * script tag early.
 */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
