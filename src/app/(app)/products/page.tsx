import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/list-params";
import { CategoriesDialog } from "@/features/catalog/components/categories-dialog";
import { ProductFormSheet } from "@/features/catalog/components/product-form";
import { ProductsTable } from "@/features/catalog/components/products-table";
import { listCategories, listProducts } from "@/features/catalog/queries.server";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const session = await requirePage("products.view");
  const sp = await searchParams;
  const [{ rows, total, query }, categories] = await Promise.all([listProducts(sp), listCategories()]);
  const canManage = can(session, "products.manage");
  const catOptions = categories.map((c) => ({ id: c.id, name: c.name, isActive: c.is_active }));
  return (
    <>
      <PageHeader
        title="Products"
        description="Katalog produk & layanan sebagai referensi penawaran. Harga aktual ditentukan per pesanan."
        actions={
          <>
            <CategoriesDialog categories={categories} canManage={canManage} />
            {canManage ? <ProductFormSheet trigger="create" categories={catOptions} /> : null}
          </>
        }
      />
      <ProductsTable rows={rows} total={total} query={query} categories={catOptions} canManage={canManage} />
    </>
  );
}
