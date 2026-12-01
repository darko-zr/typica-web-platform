import MenuMedia from '../MenuMedia/MenuMedia.jsx'
import PageBanner from '../PageBanner/PageBanner.jsx'
import './CategoryBanner.css'

function CategoryBanner({ category }) {
  return (
    <PageBanner
      image={category?.image}
      title={category?.name}
      subtitle={category && (category.description ?? 'Explora los productos de esta categoría.')}
      fallback={category && <MenuMedia icon={category.icon} decorative />}
      className="category-banner"
    />
  )
}

export default CategoryBanner
