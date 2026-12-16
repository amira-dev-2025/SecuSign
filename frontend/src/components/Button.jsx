export default function Button({ children, ...props }) {
  return (
    <button className="bouton" {...props}>
      {children}
    </button>
  );
}