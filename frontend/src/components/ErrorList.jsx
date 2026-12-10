// Shows a list of error messages in a red box (renders nothing when empty).
export default function ErrorList({ messages }) {
  if (!messages?.length) return null;
  return (
    <div className="alert alert-error" role="alert">
      {messages.length === 1 ? (
        messages[0]
      ) : (
        <ul>
          {messages.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
