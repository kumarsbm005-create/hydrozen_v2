export default function Home() {
  return (
    <main style={{ padding: 40 }}>
      <h1>Environment Test</h1>

      <pre>
        URL: {String(process.env.NEXT_PUBLIC_SUPABASE_URL)}
      </pre>

      <pre>
        KEY: {String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)}
      </pre>
    </main>
  );
}