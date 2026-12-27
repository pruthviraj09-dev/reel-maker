import { FilmPage } from "@/components/FilmPage";
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <FilmPage id={(await params).id} />; }
