const tickets = [];

const createLocalSupportTicket = (payload) => {
  const ticket = {
    _id: `local-support-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  tickets.unshift(ticket);
  return ticket;
};

const getAllLocalSupportTickets = () => [...tickets];

module.exports = { createLocalSupportTicket, getAllLocalSupportTickets };
