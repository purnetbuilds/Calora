import { useEffect } from "react";

export const useTitle = (page?: string) => {
  useEffect(() => {
    document.title = page ? `${page} | Calora` : "Calora | Dessert for every diet";
  }, [page]);
};
