// Récupère un événement et le rôle d'un utilisateur dans cet événement.
// Renvoie { event, role } :
//  - event : l'événement trouvé (ou null s'il n'existe pas)
//  - role : 'organizer', 'participant' ou null
const getEventAccess = async (connect, eventId, userId) => {
  const event = await connect.model('Event').findById(eventId);

  if (!event) {
    return { event: null, role: null };
  }

  if (event.organizers.includes(userId)) {
    return { event, role: 'organizer' };
  }

  if (event.participants.includes(userId)) {
    return { event, role: 'participant' };
  }

  return { event, role: null };
};

export default getEventAccess;
