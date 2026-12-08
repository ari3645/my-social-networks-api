import GroupModel from '../models/group.mjs';
import sendError from '../utils/errors.mjs';

const Groups = class Groups {
  constructor(app, connect) {
    this.app = app;
    this.GroupModel = connect.model('Group', GroupModel);

    this.run();
  }

  // Vérifie les règles métier d'un groupe, renvoie un message d'erreur ou null
  checkGroup(group) {
    if (group.admins.length === 0) {
      return 'A group needs at least one admin';
    }

    if (group.members.length === 0) {
      return 'A group needs at least one member';
    }

    return null;
  }

  // POST /groups -> créer un groupe
  create() {
    this.app.post('/groups', async (req, res) => {
      try {
        // Le créateur (utilisateur connecté) est automatiquement admin et membre
        const otherAdmins = Array.isArray(req.body.admins)
          ? req.body.admins.filter((id) => id !== req.user.id)
          : [];
        const otherMembers = Array.isArray(req.body.members)
          ? req.body.members.filter((id) => id !== req.user.id)
          : [];
        const group = new this.GroupModel({
          ...req.body,
          admins: [req.user.id, ...otherAdmins],
          members: [req.user.id, ...otherMembers]
        });

        await group.validate();

        const error = this.checkGroup(group);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedGroup = await group.save();

        res.status(201).json(savedGroup);
      } catch (err) {
        console.error(`[ERROR] POST /groups -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /groups -> récupérer tous les groupes
  showAll() {
    this.app.get('/groups', async (req, res) => {
      try {
        const groups = await this.GroupModel.find()
          .populate('admins', 'firstname lastname email avatar')
          .populate('members', 'firstname lastname email avatar');

        res.status(200).json(groups);
      } catch (err) {
        console.error(`[ERROR] GET /groups -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // GET /groups/:id -> récupérer un groupe
  showById() {
    this.app.get('/groups/:id', async (req, res) => {
      try {
        const group = await this.GroupModel.findById(req.params.id)
          .populate('admins', 'firstname lastname email avatar')
          .populate('members', 'firstname lastname email avatar');

        if (!group) {
          res.status(404).json({ code: 404, message: 'Group not found' });
          return;
        }

        res.status(200).json(group);
      } catch (err) {
        console.error(`[ERROR] GET /groups/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // PUT /groups/:id -> modifier un groupe
  update() {
    this.app.put('/groups/:id', async (req, res) => {
      try {
        const group = await this.GroupModel.findById(req.params.id);

        if (!group) {
          res.status(404).json({ code: 404, message: 'Group not found' });
          return;
        }

        // Seul un admin peut modifier le groupe
        if (!group.admins.includes(req.user.id)) {
          res.status(403).json({ code: 403, message: 'Only an admin of this group can do this' });
          return;
        }

        group.set(req.body);
        const error = this.checkGroup(group);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedGroup = await group.save();

        res.status(200).json(savedGroup);
      } catch (err) {
        console.error(`[ERROR] PUT /groups/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  // DELETE /groups/:id -> supprimer un groupe
  delete() {
    this.app.delete('/groups/:id', async (req, res) => {
      try {
        // Seul le propriétaire (ou l'organisateur/admin) peut modifier ou supprimer
        const existing = await this.GroupModel.findById(req.params.id);

        if (!existing) {
          res.status(404).json({ code: 404, message: 'Group not found' });
          return;
        }

        if (!existing.admins.includes(req.user.id)) {
          res.status(403).json({ code: 403, message: 'Only an admin of this group can do this' });
          return;
        }

        const group = await this.GroupModel.findByIdAndDelete(req.params.id);

        if (!group) {
          res.status(404).json({ code: 404, message: 'Group not found' });
          return;
        }

        res.status(200).json(group);
      } catch (err) {
        console.error(`[ERROR] DELETE /groups/:id -> ${err}`);
        sendError(res, err);
      }
    });
  }

  run() {
    this.create();
    this.showAll();
    this.showById();
    this.update();
    this.delete();
  }
};

export default Groups;
