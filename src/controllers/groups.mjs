import GroupModel from '../models/group.mjs';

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
        const group = new this.GroupModel(req.body);
        const error = this.checkGroup(group);

        if (error) {
          res.status(400).json({ code: 400, message: error });
          return;
        }

        const savedGroup = await group.save();

        res.status(201).json(savedGroup);
      } catch (err) {
        console.error(`[ERROR] POST /groups -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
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
        res.status(500).json({ code: 500, message: 'Internal Server error' });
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
        res.status(400).json({ code: 400, message: 'Bad request' });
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
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /groups/:id -> supprimer un groupe
  delete() {
    this.app.delete('/groups/:id', async (req, res) => {
      try {
        const group = await this.GroupModel.findByIdAndDelete(req.params.id);

        if (!group) {
          res.status(404).json({ code: 404, message: 'Group not found' });
          return;
        }

        res.status(200).json(group);
      } catch (err) {
        console.error(`[ERROR] DELETE /groups/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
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
