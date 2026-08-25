import { loginAction } from "@/lib/actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const q = await searchParams;
  return (
    <div className="grid min-h-full place-items-center px-4">
      <div className="card w-full max-w-md p-8">
        <div className="mb-6">
          <div className="text-sm font-semibold tracking-[0.18em] text-[#e2b657]">ECOSYSTEM</div>
          <h1 className="mt-2 text-2xl font-semibold">Sign in to continue audits</h1>
          <p className="mt-2 text-sm text-[#93a4bb]">
            Controlled learning workspace. AI findings always require auditor verification.
          </p>
        </div>
        {q.error ? (
          <p className="mb-3 text-sm text-[#f07167]">Invalid credentials. Try the demo accounts below.</p>
        ) : null}
        <form action={loginAction} className="space-y-4">
          <label className="block text-sm">
            Email
            <input name="email" type="email" defaultValue="admin@avni.tech" className="mt-1" />
          </label>
          <label className="block text-sm">
            Password
            <input name="password" type="password" defaultValue="admin123" className="mt-1" />
          </label>
          <button className="w-full rounded-xl bg-[#e2b657] py-2.5 font-semibold text-[#08111c]">
            Enter workspace
          </button>
        </form>
        <p className="mt-6 text-xs text-[#93a4bb]">
          Demo accounts: admin@avni.tech / admin123 (admin) and auditor@avni.tech / auditor123
          (auditor).
        </p>
      </div>
    </div>
  );
}
