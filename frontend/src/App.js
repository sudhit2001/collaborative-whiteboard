import React from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import LoginButton from './LoginButton';
import LogoutButton from './LogoutButton';
import Whiteboard from './whiteboard';

const App = () => {
  const { isAuthenticated, isLoading } = useAuth0();

  // Show a loading spinner or message while checking auth state
  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="App">
      {!isAuthenticated ? (
        <LoginButton />
      ) : (
        <>
          <LogoutButton />
          <Whiteboard />
        </>
      )}
    </div>
  );
};

export default App;
