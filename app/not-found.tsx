import Link from 'next/link';
export default function NotFound() {
  return <main className="grid min-h-screen place-items-center p-6 text-center"><div><h1 className="text-3xl font-bold">Page not found</h1><Link className="mt-3 inline-block underline" href="/">Go home</Link></div></main>;
}
