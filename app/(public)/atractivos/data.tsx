// data.tsx
import { Attraction, BackendAtractivo, AttractionCategory } from "./types";
import { coverImage } from "@/lib/cover-image";

export const categories: AttractionCategory[] = ["Todos" , "Arqueología" , "Museo" , "Patrimonio" , "Parque Tematico" , "Sitio Turistico Cultural" , "Sitio Turistico Natural"];

/**
 * Función Adaptadora: Convierte la respuesta de Laravel al formato visual de Next.js
 */
export const mapBackendToFrontend = (backendData: BackendAtractivo[]): Attraction[] => {
  return backendData.map((item, index) => {
    // Portada: url_foto (top-level) > foto is_portada > fotos[0].
    const imageUrl = coverImage(item as unknown as Record<string, unknown>) || "/images/attraction-catedral.jpg";

    return {
      id: item.id_atractivo_turistico,
      title: item.nombre,
      description: item.descripcion || "Sin descripción disponible.",
      image: imageUrl,
      category: item.tipo,
      distance: item.direccion ? item.direccion.direccion : "Sogamoso",
      duration: item.horario || "Abierto al público", 
      featured: index === 0,
    };
  });
};