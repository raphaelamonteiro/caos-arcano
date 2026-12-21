
import Link from "next/link";

export default function Navbar() {
    return (
        <nav className="w-full border-b border-gray-200 px-8 py-4">
            <div className="mx-auto flex max-w-6xl items-center justify-between">
                <Link href="/" className="text-xl font-bold">
                    MeuProjeto
                </Link>

                <div className="flex items-center gap-6">
                    <Link href="/" className="text-gray-600 hover:text-black">
                        Home
                    </Link>

                    <Link href="/sobre" className="text-gray-600 hover:text-black">
                        Sobre
                    </Link>

                    <Link href="/contato" className="text-gray-600 hover:text-black">
                        Contato
                    </Link>
                </div>

                <Link href="/login"
                    className="rounded-lg bg-black px-4 py-2 text-white hover:bg-gray-800">
                    Entrar
                </Link>
            </div>
        </nav>
    );
}
