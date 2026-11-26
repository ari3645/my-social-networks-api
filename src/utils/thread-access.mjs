// Indique ce qu'un utilisateur a le droit de faire dans un fil de discussion.
// Renvoie { role, canPost } :
//  - role : 'admin' (admin du groupe / organisateur de l'événement),
//           'member' (membre du groupe / participant de l'événement) ou null
//  - canPost : true si l'utilisateur peut publier un message dans le fil
const getThreadAccess = async (connect, thread, userId) => {
  if (thread.group) {
    const group = await connect.model('Group').findById(thread.group);

    if (!group) {
      return { role: null, canPost: false };
    }

    if (group.admins.includes(userId)) {
      return { role: 'admin', canPost: true };
    }

    if (group.members.includes(userId)) {
      // Dans un groupe, les membres publient seulement si c'est autorisé
      return { role: 'member', canPost: group.allowMembersToPost };
    }

    return { role: null, canPost: false };
  }

  const event = await connect.model('Event').findById(thread.event);

  if (!event) {
    return { role: null, canPost: false };
  }

  if (event.organizers.includes(userId)) {
    return { role: 'admin', canPost: true };
  }

  if (event.participants.includes(userId)) {
    return { role: 'member', canPost: true };
  }

  return { role: null, canPost: false };
};

export default getThreadAccess;
