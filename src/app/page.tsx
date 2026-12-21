
import Navbar from "@/components/Navbar";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50">
      <Navbar />

      <section className="mx-auto flex max-w-6xl flex-col items-center justify-center px-8 py-32 text-center">
        <h1 className="text-5xl font-bold text-gray-900">
          Bem-vindo ao meu projeto!
        </h1>

        <p className="mt-4 max-w-xl text-lg text-gray-600">
          Um projeto desenvolvido com Next.js, React e Tailwind CSS.
        </p>

        <button className="mt-8 rounded-lg bg-black px-6 py-3 text-white transition hover:bg-gray-800">
          Começar agora
        </button>
      </section>
    </main>
  );
}
