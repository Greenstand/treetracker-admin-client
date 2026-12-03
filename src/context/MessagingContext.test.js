import React, { useContext } from 'react';
import { render, screen, act } from '@testing-library/react';
import api from '../api/messaging';
import { MessagingContext, MessagingProvider } from './MessagingContext';

jest.mock('../api/messaging', () => ({
  __esModule: true,
  default: {
    getMessages: jest.fn(),
    getAuthors: jest.fn(),
  },
}));

const TestConsumer = () => {
  const { loadMessages, errorMessage } = useContext(MessagingContext);

  return (
    <div>
      <button onClick={loadMessages}>Load messages</button>
      <div data-testid="error-message">{errorMessage}</div>
    </div>
  );
};

describe('MessagingProvider loadMessages', () => {
  beforeEach(() => {
    localStorage.setItem('user', JSON.stringify({ userName: 'test-user' }));
    jest.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('displays configuration error when messaging handle is not found', async () => {
    api.getMessages.mockRejectedValue({
      status: 404,
      message: 'Author handle not found',
    });

    render(
      <MessagingProvider>
        <TestConsumer />
      </MessagingProvider>
    );

    await act(async () => {
      screen.getByText('Load messages').click();
    });

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'Configuration Error: Your user is not yet configured for messaging access.'
    );
  });

  it('displays generic error when the messaging API fails', async () => {
    api.getMessages.mockRejectedValue({
      status: 500,
      message: 'Internal Server Error',
    });

    render(
      <MessagingProvider>
        <TestConsumer />
      </MessagingProvider>
    );

    await act(async () => {
      screen.getByText('Load messages').click();
    });

    expect(screen.getByTestId('error-message')).toHaveTextContent(
      'Sorry, there was a problem loading your messages.'
    );
  });

  it('loads messages successfully', async () => {
    api.getMessages.mockResolvedValue({
      messages: [],
    });

    render(
      <MessagingProvider>
        <TestConsumer />
      </MessagingProvider>
    );

    await act(async () => {
      screen.getByText('Load messages').click();
    });

    expect(api.getMessages).toHaveBeenCalledWith('test-user');

    expect(screen.getByTestId('error-message')).toBeEmptyDOMElement();
  });
});
