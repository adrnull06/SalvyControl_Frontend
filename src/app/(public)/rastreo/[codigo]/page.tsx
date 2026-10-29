import RastreoPublico from "@/components/rastreo/RastreoPublico";

export default async function RastreoCodigoPage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;

  return <RastreoPublico codigoInicial={codigo} />;
}