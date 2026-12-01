import BranchCard from '../BranchCard/BranchCard.jsx'
import './BranchList.css'

function BranchList({ branches, label, cardHeading = 'h3' }) {
  return (
    <div className="branch-list">
      <ul className="branch-list__items" aria-label={label} role="list">
        {branches.map((branch) => (
          <li key={branch.id} className="branch-list__item">
            <BranchCard branch={branch} heading={cardHeading} wide={branches.length === 1} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default BranchList
