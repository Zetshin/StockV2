import BottomNav from '../../components/BottomNav';
import UserHeader from '../../components/UserHeader';
import './UserProductsPage.css';

interface UserPlaceholderPageProps {
  title: string;
  description: string;
}

export default function UserPlaceholderPage({
  title,
  description,
}: UserPlaceholderPageProps) {
  return (
    <div className="user-shell">
      <UserHeader />
      <div className="user-shell__container">
        <main className="products-content">
          <section className="empty-state">
            <p className="empty-state__title">{title}</p>
            <p className="empty-state__desc">{description}</p>
          </section>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
