import AlbumModel from '../models/album.mjs';

const Albums = class Albums {
  constructor(app, connect) {
    this.app = app;
    this.connect = connect;
    this.AlbumModel = connect.model('Album', AlbumModel);

    this.run();
  }

  // POST /albums -> créer un album pour un événement
  create() {
    this.app.post('/albums', async (req, res) => {
      try {
        const album = new this.AlbumModel(req.body);

        await album.validate();

        const event = await this.connect.model('Event').findById(album.event);

        if (!event) {
          res.status(404).json({ code: 404, message: 'Event not found' });
          return;
        }

        const savedAlbum = await album.save();

        res.status(201).json(savedAlbum);
      } catch (err) {
        console.error(`[ERROR] POST /albums -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /albums -> récupérer les albums (filtrables avec ?event=...)
  showAll() {
    this.app.get('/albums', async (req, res) => {
      try {
        const filter = {};

        if (req.query.event) filter.event = req.query.event;

        const albums = await this.AlbumModel.find(filter);

        res.status(200).json(albums);
      } catch (err) {
        console.error(`[ERROR] GET /albums -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // GET /albums/:id -> récupérer un album
  showById() {
    this.app.get('/albums/:id', async (req, res) => {
      try {
        const album = await this.AlbumModel.findById(req.params.id);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] GET /albums/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // PUT /albums/:id -> modifier le nom / la description d'un album
  update() {
    this.app.put('/albums/:id', async (req, res) => {
      try {
        const album = await this.AlbumModel.findByIdAndUpdate(
          req.params.id,
          { name: req.body.name, description: req.body.description },
          { new: true, runValidators: true }
        );

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] PUT /albums/:id -> ${err}`);
        res.status(400).json({ code: 400, message: 'Bad request' });
      }
    });
  }

  // DELETE /albums/:id -> supprimer un album, ses photos et leurs commentaires
  delete() {
    this.app.delete('/albums/:id', async (req, res) => {
      try {
        const album = await this.AlbumModel.findByIdAndDelete(req.params.id);

        if (!album) {
          res.status(404).json({ code: 404, message: 'Album not found' });
          return;
        }

        const photos = await this.connect.model('Photo').find({ album: album.id });
        const photoIds = photos.map((photo) => photo.id);

        await this.connect.model('PhotoComment').deleteMany({ photo: { $in: photoIds } });
        await this.connect.model('Photo').deleteMany({ album: album.id });

        res.status(200).json(album);
      } catch (err) {
        console.error(`[ERROR] DELETE /albums/:id -> ${err}`);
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

export default Albums;
